import { describe, it, expect } from 'vitest';
import { getDemoRepoSnapshot } from '@/lib/fixtures/demo-repo';
import { redactSecrets } from '@/lib/analyzers/redact';
import { runDiscovery } from '@/lib/analyzers/discovery';
import { runSecretsAnalyzer } from '@/lib/analyzers/secrets';
import { extractApiSurface } from '@/lib/analyzers/api-extractor';
import { analyzeSqlMigrations } from '@/lib/analyzers/sql-migrations';

describe('deterministic analyzers', () => {
  it('redacts secret-like values without leaking raw tokens', () => {
    const raw = `const key = "sk_test_demo_51N9xYzAbCdEfGhIjKlMnOpQrStUvWxYz";\nDATABASE_URL=postgres://user:supersecret@localhost:5432/db`;
    const redacted = redactSecrets(raw);

    expect(redacted).not.toContain('51N9xYzAbCdEfGhIjKlMnOpQrStUvWxYz');
    expect(redacted).not.toContain('supersecret');
    expect(redacted).toContain('[REDACTED]');
  });

  it('discovers frameworks and package managers from package.json', () => {
    const snapshot = getDemoRepoSnapshot();
    const res = runDiscovery(snapshot);

    expect(res.frameworks).toContain('Next.js');
    expect(res.frameworks).toContain('React');
    expect(res.packageManagers).toContain('npm');
    expect(res.engine.status).toBe('completed');
  });

  it('detects exposed client env vars and secret-like assignments with redacted evidence', () => {
    const snapshot = getDemoRepoSnapshot();
    const res = runSecretsAnalyzer('scan-1', snapshot);

    expect(res.findings.length).toBeGreaterThanOrEqual(2);
    const allExcerpts = res.evidence.map((e) => e.excerpt).join('\n');
    expect(allExcerpts).not.toContain('9876543210abcdef9876543210abcdef');
    expect(allExcerpts).not.toContain('51N9xYzAbCdEfGhIjKlMnOpQrStUvWxYz');
    expect(res.findings.every((f) => f.evidenceIds.length > 0)).toBe(true);
  });

  it('extracts frontend API calls and backend route declarations with line numbers', () => {
    const snapshot = getDemoRepoSnapshot();
    const res = extractApiSurface('scan-1', snapshot);

    expect(res.frontendCalls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'POST', path: '/api/profile', filePath: 'src/app/profile/page.tsx' }),
        expect.objectContaining({ method: 'POST', path: '/api/user/profile', filePath: 'src/app/settings/page.tsx' }),
      ]),
    );
    expect(res.backendRoutes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'POST', path: '/api/user/profile', filePath: 'src/app/api/user/profile/route.ts' }),
      ]),
    );
  });

  it('parses SQL migration tables/columns and literal SQL column references', () => {
    const snapshot = getDemoRepoSnapshot();
    const res = analyzeSqlMigrations('scan-1', snapshot);

    expect(res.tables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tableName: 'users',
          columns: expect.arrayContaining(['id', 'email', 'full_name', 'created_at']),
        }),
      ]),
    );
    expect(res.sqlRefs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tableName: 'users',
          columns: expect.arrayContaining(['display_name']),
          filePath: 'src/app/api/user/profile/route.ts',
        }),
      ]),
    );
  });

  it('flags public table with RLS never enabled or later disabled as critical', () => {
    const base = getDemoRepoSnapshot();
    const res = analyzeSqlMigrations('scan-rls-disabled', {
      ...base,
      files: [
        {
          path: 'supabase/migrations/001_init.sql',
          content: `CREATE TABLE public.invoices (id uuid PRIMARY KEY, user_id uuid);\nCREATE TABLE public.notes (id uuid PRIMARY KEY, user_id uuid);\nALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;`,
          sizeBytes: 150,
        },
        {
          path: 'supabase/migrations/002_disable.sql',
          content: `ALTER TABLE public.notes DISABLE ROW LEVEL SECURITY;`,
          sizeBytes: 50,
        },
      ],
    });

    expect(res.findings).toHaveLength(2);
    expect(res.findings.every((f) => f.severity === 'critical' && f.ruleId === 'DB-RLS-DISABLED')).toBe(true);
    expect(res.findings[0].description).toContain('anon/authenticated');
  });

  it('flags RLS enabled with no policy as info (default deny)', () => {
    const base = getDemoRepoSnapshot();
    const res = analyzeSqlMigrations('scan-rls-nopolicy', {
      ...base,
      files: [
        {
          path: 'supabase/migrations/001_init.sql',
          content: `CREATE TABLE public.invoices (id uuid PRIMARY KEY, user_id uuid);\nALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;`,
          sizeBytes: 120,
        },
      ],
    });

    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].severity).toBe('info');
    expect(res.findings[0].ruleId).toBe('DB-RLS-NO-POLICY');
    expect(res.findings[0].description).toContain('denied by default');
  });

  it('flags USING (true) / WITH CHECK (true) for client writes as high and SELECT as medium warning, ignoring service_role', () => {
    const base = getDemoRepoSnapshot();
    const res = analyzeSqlMigrations('scan-rls-permissive', {
      ...base,
      files: [
        {
          path: 'supabase/migrations/001_init.sql',
          content: [
            'CREATE TABLE public.posts (id uuid PRIMARY KEY, user_id uuid);',
            'ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;',
            'CREATE POLICY "Public read" ON public.posts FOR SELECT TO anon USING (true);',
            'CREATE POLICY "Open insert" ON public.posts FOR INSERT TO authenticated WITH CHECK (true);',
            'CREATE POLICY "Service admin" ON public.posts FOR ALL TO service_role USING (true) WITH CHECK (true);',
          ].join('\n'),
          sizeBytes: 300,
        },
      ],
    });

    expect(res.findings).toHaveLength(2);
    expect(res.findings.find((f) => f.ruleId === 'DB-RLS-PERMISSIVE-SELECT')?.severity).toBe('medium');
    expect(res.findings.find((f) => f.ruleId === 'DB-RLS-PERMISSIVE-WRITE')?.severity).toBe('high');
    expect(res.findings.some((f) => f.title.includes('Service admin'))).toBe(false);
  });

  it('produces no RLS finding for a correct owner-only policy', () => {
    const base = getDemoRepoSnapshot();
    const res = analyzeSqlMigrations('scan-rls-owner', {
      ...base,
      files: [
        {
          path: 'supabase/migrations/001_init.sql',
          content: [
            'CREATE TABLE public.invoices (id uuid PRIMARY KEY, user_id uuid);',
            'ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;',
            'CREATE POLICY "Owner access" ON public.invoices FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
          ].join('\n'),
          sizeBytes: 240,
        },
      ],
    });

    expect(res.findings).toHaveLength(0);
  });
});

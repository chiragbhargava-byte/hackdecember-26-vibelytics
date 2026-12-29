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
});

import type { EngineResult, Evidence, Finding, ScanSnapshot } from '@/lib/types/scan';
import { getLineExcerpt } from '@/lib/analyzers/redact';

export interface SqlTableDecl {
  tableName: string;
  columns: string[];
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
}

export interface SqlColumnRef {
  tableName: string;
  columns: string[];
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
}

export interface SqlAnalysisOutput {
  tables: SqlTableDecl[];
  sqlRefs: SqlColumnRef[];
  findings: Finding[];
  evidence: Evidence[];
  engine: EngineResult;
}

interface RlsPolicyState {
  name: string;
  command: 'ALL' | 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';
  roles: string[];
  usingTrue: boolean;
  withCheckTrue: boolean;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
}

interface PublicTableRlsState {
  tableName: string;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
  rlsEnabled: boolean;
  rlsEverEnabled: boolean;
  lastChangeEvidenceId?: string;
  lastChangeFilePath?: string;
  lastChangeLineStart?: number;
  lastChangeLineEnd?: number;
  policies: Map<string, RlsPolicyState>;
}

function isTrivialTrueExpr(expr: string | undefined): boolean {
  if (!expr) return false;
  const cleaned = expr.trim().replace(/^\(+|\)+$/g, '').trim().toLowerCase();
  return cleaned === 'true' || cleaned === '1=1' || cleaned === '1 = 1';
}

function parseTableIdentifier(raw: string): { schema: string; table: string } {
  const cleaned = raw.replace(/"/g, '').trim().toLowerCase();
  const parts = cleaned.split('.');
  if (parts.length >= 2) {
    return { schema: parts[0], table: parts[1] };
  }
  return { schema: 'public', table: parts[0] };
}

function extractParenClause(stmt: string, keyword: 'USING' | 'WITH\\s+CHECK'): string | undefined {
  const re = new RegExp(`\\b${keyword}\\s*\\(`, 'i');
  const match = re.exec(stmt);
  if (!match) return undefined;
  let depth = 1;
  let i = match.index + match[0].length;
  const start = i;
  while (i < stmt.length && depth > 0) {
    if (stmt[i] === '(') depth++;
    else if (stmt[i] === ')') depth--;
    i++;
  }
  return depth === 0 ? stmt.slice(start, i - 1) : undefined;
}

export function analyzeSqlMigrations(scanId: string, snapshot: ScanSnapshot): SqlAnalysisOutput {
  const started = Date.now();
  const tables: SqlTableDecl[] = [];
  const sqlRefs: SqlColumnRef[] = [];
  const findings: Finding[] = [];
  const evidence: Evidence[] = [];
  const now = new Date().toISOString();
  let evCounter = 0;
  let findCounter = 0;

  const publicTables = new Map<string, PublicTableRlsState>();

  const sqlFiles = snapshot.files
    .filter((f) => f.path.endsWith('.sql'))
    .sort((a, b) => a.path.localeCompare(b.path));

  for (const file of sqlFiles) {
    const stmtRe = /[^;]+;/g;
    let stmtMatch: RegExpExecArray | null;
    while ((stmtMatch = stmtRe.exec(file.content)) !== null) {
      const stmt = stmtMatch[0];
      const lineNum = file.content.slice(0, stmtMatch.index).split(/\r?\n/).length;

      const createMatch = stmt.match(
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:"?[a-zA-Z_][a-zA-Z0-9_]*"?\.)?"?[a-zA-Z_][a-zA-Z0-9_]*"?)\s*\(([\s\S]*)\)\s*;$/i,
      );
      if (createMatch) {
        const { schema, table: tableName } = parseTableIdentifier(createMatch[1]);
        const body = createMatch[2];
        const columns: string[] = [];
        for (const rawLine of body.split(',')) {
          const line = rawLine.trim();
          if (!line || /^(PRIMARY|FOREIGN|UNIQUE|CONSTRAINT|CHECK)\b/i.test(line)) continue;
          const colMatch = line.match(/^"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s+/);
          if (colMatch) {
            columns.push(colMatch[1].toLowerCase());
          }
        }
        evCounter++;
        const evId = `ev-sql-mig-${evCounter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, lineNum, 3);
        evidence.push({
          id: evId,
          scanId,
          type: 'sql_migration',
          source: 'sql-migrations',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          metadata: { schema, tableName, columns: columns.join(', ') },
          timestamp: now,
        });
        tables.push({
          tableName,
          columns,
          filePath: file.path,
          lineStart,
          lineEnd,
          evidenceId: evId,
        });

        if (schema === 'public' && !publicTables.has(tableName)) {
          publicTables.set(tableName, {
            tableName,
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
            rlsEnabled: false,
            rlsEverEnabled: false,
            policies: new Map(),
          });
        }
        continue;
      }

      const rlsMatch = stmt.match(
        /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?((?:"?[a-zA-Z_][a-zA-Z0-9_]*"?\.)?"?[a-zA-Z_][a-zA-Z0-9_]*"?)\s+(ENABLE|DISABLE)\s+ROW\s+LEVEL\s+SECURITY/i,
      );
      if (rlsMatch) {
        const { schema, table: tableName } = parseTableIdentifier(rlsMatch[1]);
        if (schema === 'public') {
          const enabled = rlsMatch[2].toUpperCase() === 'ENABLE';
          evCounter++;
          const evId = `ev-sql-rls-${evCounter}`;
          const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, lineNum, 2);
          evidence.push({
            id: evId,
            scanId,
            type: 'sql_migration',
            source: 'sql-migrations',
            filePath: file.path,
            lineStart,
            lineEnd,
            excerpt,
            commitSha: snapshot.commitSha,
            metadata: { schema, tableName, rlsEnabled: String(enabled) },
            timestamp: now,
          });
          const state = publicTables.get(tableName) ?? {
            tableName,
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
            rlsEnabled: false,
            rlsEverEnabled: false,
            policies: new Map<string, RlsPolicyState>(),
          };
          state.rlsEnabled = enabled;
          if (enabled) state.rlsEverEnabled = true;
          state.lastChangeEvidenceId = evId;
          state.lastChangeFilePath = file.path;
          state.lastChangeLineStart = lineStart;
          state.lastChangeLineEnd = lineEnd;
          publicTables.set(tableName, state);
        }
        continue;
      }

      const policyMatch = stmt.match(
        /CREATE\s+POLICY\s+(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_]*))\s+ON\s+((?:"?[a-zA-Z_][a-zA-Z0-9_]*"?\.)?"?[a-zA-Z_][a-zA-Z0-9_]*"?)([\s\S]*);$/i,
      );
      if (policyMatch) {
        const policyName = (policyMatch[1] ?? policyMatch[2]).trim();
        const { schema, table: tableName } = parseTableIdentifier(policyMatch[3]);
        if (schema === 'public') {
          const rest = policyMatch[4];
          const cmdMatch = rest.match(/\bFOR\s+(ALL|SELECT|INSERT|UPDATE|DELETE)\b/i);
          const command = (cmdMatch ? cmdMatch[1].toUpperCase() : 'ALL') as RlsPolicyState['command'];
          const toMatch = rest.match(/\bTO\s+([a-zA-Z0-9_,\s]+?)(?=\s+(?:USING|WITH\s+CHECK)\b|$)/i);
          const roles = toMatch
            ? toMatch[1]
                .split(',')
                .map((r) => r.trim().toLowerCase())
                .filter(Boolean)
            : ['public'];
          const usingExpr = extractParenClause(rest, 'USING');
          const withCheckExpr = extractParenClause(rest, 'WITH\\s+CHECK');

          evCounter++;
          const evId = `ev-sql-pol-${evCounter}`;
          const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, lineNum, 3);
          evidence.push({
            id: evId,
            scanId,
            type: 'sql_migration',
            source: 'sql-migrations',
            filePath: file.path,
            lineStart,
            lineEnd,
            excerpt,
            commitSha: snapshot.commitSha,
            metadata: { schema, tableName, policyName, command, roles: roles.join(', ') },
            timestamp: now,
          });

          const state = publicTables.get(tableName) ?? {
            tableName,
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
            rlsEnabled: false,
            rlsEverEnabled: false,
            policies: new Map<string, RlsPolicyState>(),
          };
          state.policies.set(policyName.toLowerCase(), {
            name: policyName,
            command,
            roles,
            usingTrue: isTrivialTrueExpr(usingExpr),
            withCheckTrue: isTrivialTrueExpr(withCheckExpr),
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
          });
          publicTables.set(tableName, state);
        }
        continue;
      }

      const dropPolicyMatch = stmt.match(
        /DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_]*))\s+ON\s+((?:"?[a-zA-Z_][a-zA-Z0-9_]*"?\.)?"?[a-zA-Z_][a-zA-Z0-9_]*"?)/i,
      );
      if (dropPolicyMatch) {
        const policyName = (dropPolicyMatch[1] ?? dropPolicyMatch[2]).trim().toLowerCase();
        const { schema, table: tableName } = parseTableIdentifier(dropPolicyMatch[3]);
        if (schema === 'public') {
          publicTables.get(tableName)?.policies.delete(policyName);
        }
      }
    }
  }

  for (const file of snapshot.files) {
    if (/\.(ts|tsx|js|jsx)$/.test(file.path)) {
      const lines = file.content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        const updateMatch = line.match(/UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+SET\s+([a-zA-Z0-9_,\s=$]+)/i);
        const insertMatch = line.match(/INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]+)\)/i);
        const selectMatch = line.match(/SELECT\s+([a-zA-Z0-9_,\s]+)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);

        let tableName: string | null = null;
        let columns: string[] = [];

        if (updateMatch) {
          tableName = updateMatch[1].toLowerCase();
          columns = updateMatch[2]
            .split(',')
            .map((part) => part.split('=')[0].trim().toLowerCase())
            .filter((col) => /^[a-z_][a-z0-9_]*$/.test(col) && col !== 'where');
        } else if (insertMatch) {
          tableName = insertMatch[1].toLowerCase();
          columns = insertMatch[2]
            .split(',')
            .map((col) => col.trim().replace(/"/g, '').toLowerCase())
            .filter((col) => /^[a-z_][a-z0-9_]*$/.test(col));
        } else if (selectMatch && !selectMatch[1].includes('*')) {
          tableName = selectMatch[2].toLowerCase();
          columns = selectMatch[1]
            .split(',')
            .map((col) => col.trim().replace(/"/g, '').toLowerCase())
            .filter((col) => /^[a-z_][a-z0-9_]*$/.test(col));
        }

        if (tableName && columns.length > 0) {
          evCounter++;
          const evId = `ev-sql-ref-${evCounter}`;
          const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, idx + 1, 1);
          evidence.push({
            id: evId,
            scanId,
            type: 'sql_query',
            source: 'sql-migrations',
            filePath: file.path,
            lineStart,
            lineEnd,
            excerpt,
            commitSha: snapshot.commitSha,
            metadata: { tableName, columns: columns.join(', ') },
            timestamp: now,
          });
          sqlRefs.push({
            tableName,
            columns,
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
          });
        }
      });
    }
  }

  // Evaluate final RLS state across all migrations in order
  for (const state of publicTables.values()) {
    if (!state.rlsEnabled) {
      findCounter++;
      const evIds = state.lastChangeEvidenceId
        ? [state.evidenceId, state.lastChangeEvidenceId]
        : [state.evidenceId];
      const targetFile = state.lastChangeFilePath ?? state.filePath;
      const targetStart = state.lastChangeLineStart ?? state.lineStart;
      const targetEnd = state.lastChangeLineEnd ?? state.lineEnd;

      findings.push({
        id: `find-sql-rls-${findCounter}`,
        scanId,
        engine: 'sql-migrations',
        engineVersion: '1.1.0',
        ruleId: 'DB-RLS-DISABLED',
        category: 'database',
        title: state.rlsEverEnabled
          ? `Row Level Security disabled on public.${state.tableName}`
          : `Row Level Security never enabled on public.${state.tableName}`,
        description: state.rlsEverEnabled
          ? `RLS was enabled earlier for public.${state.tableName} but disabled in a later migration. Actual exposure also depends on table GRANT privileges to anon/authenticated.`
          : `Table public.${state.tableName} does not have RLS enabled across the scanned migrations. Actual exposure also depends on table GRANT privileges to anon/authenticated.`,
        severity: 'critical',
        confidence: 'high',
        status: 'confirmed',
        evidenceIds: Array.from(new Set(evIds)),
        recommendation: `Enable RLS with ALTER TABLE public.${state.tableName} ENABLE ROW LEVEL SECURITY; and add explicit owner-based policies (e.g., USING (auth.uid() = user_id)) for any client-accessible operations.`,
        filePath: targetFile,
        lineStart: targetStart,
        lineEnd: targetEnd,
        timestamp: now,
      });
      continue;
    }

    if (state.policies.size === 0) {
      findCounter++;
      const targetEv = state.lastChangeEvidenceId ?? state.evidenceId;
      findings.push({
        id: `find-sql-rls-${findCounter}`,
        scanId,
        engine: 'sql-migrations',
        engineVersion: '1.1.0',
        ruleId: 'DB-RLS-NO-POLICY',
        category: 'database',
        title: `RLS enabled on public.${state.tableName} with no policies`,
        description:
          'RLS is enabled with no policies, so access is denied by default for normal roles (anon/authenticated) and app queries may fail.',
        severity: 'info',
        confidence: 'high',
        status: 'confirmed',
        evidenceIds: [targetEv],
        recommendation: `If clients should query public.${state.tableName}, add an explicit policy such as USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id). Keep no policies only if access is intentionally restricted to service_role.`,
        filePath: state.lastChangeFilePath ?? state.filePath,
        lineStart: state.lastChangeLineStart ?? state.lineStart,
        lineEnd: state.lastChangeLineEnd ?? state.lineEnd,
        timestamp: now,
      });
      continue;
    }

    for (const policy of state.policies.values()) {
      const onlyServiceRole =
        policy.roles.length > 0 && policy.roles.every((role) => role === 'service_role');
      if (onlyServiceRole) continue;

      const affectsClientRoles = policy.roles.some((role) =>
        role === 'anon' || role === 'authenticated' || role === 'public',
      );
      if (!affectsClientRoles) continue;

      if (!policy.usingTrue && !policy.withCheckTrue) continue;

      const isWrite = policy.command !== 'SELECT';
      findCounter++;
      findings.push({
        id: `find-sql-rls-${findCounter}`,
        scanId,
        engine: 'sql-migrations',
        engineVersion: '1.1.0',
        ruleId: isWrite ? 'DB-RLS-PERMISSIVE-WRITE' : 'DB-RLS-PERMISSIVE-SELECT',
        category: 'database',
        title: isWrite
          ? `Permissive write RLS policy "${policy.name}" on public.${state.tableName}`
          : `Permissive SELECT RLS policy "${policy.name}" on public.${state.tableName}`,
        description: isWrite
          ? `Policy "${policy.name}" (${policy.command} for ${policy.roles.join(', ')}) uses USING (true) or WITH CHECK (true), allowing any matching client role to modify rows.`
          : `Policy "${policy.name}" (SELECT for ${policy.roles.join(', ')}) uses USING (true). This exposes all rows to those roles and may be intentional only for public read-only data.`,
        severity: isWrite ? 'high' : 'medium',
        confidence: 'high',
        status: 'confirmed',
        evidenceIds: [policy.evidenceId],
        recommendation: isWrite
          ? `Replace USING (true) / WITH CHECK (true) on "${policy.name}" with an ownership or tenant predicate such as auth.uid() = user_id.`
          : `Confirm public.${state.tableName} is intentionally public for ${policy.roles.join(', ')}; otherwise restrict SELECT with an ownership predicate such as auth.uid() = user_id.`,
        filePath: policy.filePath,
        lineStart: policy.lineStart,
        lineEnd: policy.lineEnd,
        timestamp: now,
      });
    }
  }

  return {
    tables,
    sqlRefs,
    findings,
    evidence,
    engine: {
      engine: 'sql-migrations',
      version: '1.1.0',
      status: tables.length > 0 ? 'completed' : 'partial',
      durationMs: Math.max(1, Date.now() - started),
      findingsCount: findings.length,
      limitations: tables.length === 0
        ? ['No .sql CREATE TABLE migrations found in snapshot; SQL schema and RLS checks limited.']
        : ['Evaluates SQL CREATE TABLE, ALTER TABLE ... ROW LEVEL SECURITY, CREATE/DROP POLICY, and literal SQL queries across migrations in path order.'],
    },
  };
}

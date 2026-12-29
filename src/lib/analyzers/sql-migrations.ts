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

export function analyzeSqlMigrations(scanId: string, snapshot: ScanSnapshot): SqlAnalysisOutput {
  const started = Date.now();
  const tables: SqlTableDecl[] = [];
  const sqlRefs: SqlColumnRef[] = [];
  const evidence: Evidence[] = [];
  const now = new Date().toISOString();
  let evCounter = 0;

  for (const file of snapshot.files) {
    if (file.path.endsWith('.sql')) {
      const createRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s*\(([\s\S]*?)\);/gi;
      let match: RegExpExecArray | null;
      while ((match = createRe.exec(file.content)) !== null) {
        const tableName = match[1].toLowerCase();
        const body = match[2];
        const columns: string[] = [];
        for (const rawLine of body.split(',')) {
          const line = rawLine.trim();
          if (!line || /^(PRIMARY|FOREIGN|UNIQUE|CONSTRAINT|CHECK)\b/i.test(line)) continue;
          const colMatch = line.match(/^"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s+/);
          if (colMatch) {
            columns.push(colMatch[1].toLowerCase());
          }
        }
        const lineNum = file.content.slice(0, match.index).split(/\r?\n/).length;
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
          metadata: { tableName, columns: columns.join(', ') },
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
      }
    }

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

  return {
    tables,
    sqlRefs,
    findings: [],
    evidence,
    engine: {
      engine: 'sql-migrations',
      version: '1.0.0',
      status: tables.length > 0 ? 'completed' : 'partial',
      durationMs: Math.max(1, Date.now() - started),
      findingsCount: 0,
      limitations: tables.length === 0
        ? ['No .sql CREATE TABLE migrations found in snapshot; SQL schema comparison limited.']
        : ['Parses literal SQL CREATE TABLE, SELECT, INSERT, and UPDATE statements.'],
    },
  };
}

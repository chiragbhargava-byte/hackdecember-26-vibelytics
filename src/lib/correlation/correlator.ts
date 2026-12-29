import type { CorrelationEdge, CorrelationGroup, Finding } from '@/lib/types/scan';
import type { FrontendApiCall, BackendRouteDecl } from '@/lib/analyzers/api-extractor';
import type { SqlTableDecl, SqlColumnRef } from '@/lib/analyzers/sql-migrations';

export interface CorrelateInput {
  scanId: string;
  frontendCalls: FrontendApiCall[];
  backendRoutes: BackendRouteDecl[];
  tables: SqlTableDecl[];
  sqlRefs: SqlColumnRef[];
}

export interface CorrelateOutput {
  findings: Finding[];
  correlationGroups: CorrelationGroup[];
}

export function correlateCrossLayer(input: CorrelateInput): CorrelateOutput {
  const findings: Finding[] = [];
  const correlationGroups: CorrelationGroup[] = [];
  const now = new Date().toISOString();

  let fCounter = 0;
  let gCounter = 0;

  // 1. Check each frontend call against backend routes
  for (const call of input.frontendCalls) {
    const exactMatch = input.backendRoutes.find(
      (r) => r.method === call.method && r.path === call.path,
    );

    if (!exactMatch) {
      const pathOnlyMatch = input.backendRoutes.find((r) => r.path === call.path);
      fCounter++;
      const findingId = `find-corr-${fCounter}`;
      findings.push({
        id: findingId,
        scanId: input.scanId,
        engine: 'correlator',
        engineVersion: '1.0.0',
        ruleId: 'API-ROUTE-MISMATCH',
        category: 'api_contract',
        title: pathOnlyMatch
          ? `HTTP method mismatch for ${call.path} (frontend ${call.method} vs backend ${pathOnlyMatch.method})`
          : `Frontend calls ${call.method} ${call.path}, but no matching backend route was found`,
        description: pathOnlyMatch
          ? `Frontend code in ${call.filePath} sends ${call.method} ${call.path}, while ${pathOnlyMatch.filePath} only declares ${pathOnlyMatch.method}.`
          : `Frontend code in ${call.filePath} calls ${call.method} ${call.path}, which does not match any statically discovered backend route handler.`,
        severity: 'high',
        confidence: input.backendRoutes.length > 0 ? 'high' : 'low',
        status: input.backendRoutes.length > 0 ? 'confirmed' : 'candidate',
        evidenceIds: pathOnlyMatch ? [call.evidenceId, pathOnlyMatch.evidenceId] : [call.evidenceId],
        recommendation: `Align the frontend request path/method in ${call.filePath} with an implemented backend route handler.`,
        filePath: call.filePath,
        lineStart: call.lineStart,
        lineEnd: call.lineEnd,
        timestamp: now,
      });
      continue;
    }

    // 2. For matched route, inspect SQL references in the same handler file
    const handlerSqlRefs = input.sqlRefs.filter((ref) => ref.filePath === exactMatch.filePath);
    for (const sqlRef of handlerSqlRefs) {
      const tableDecl = input.tables.find((t) => t.tableName === sqlRef.tableName);
      if (!tableDecl) continue;

      const missingCols = sqlRef.columns.filter((col) => !tableDecl.columns.includes(col));
      if (missingCols.length === 0) continue;

      gCounter++;
      fCounter++;
      const groupId = `corr-group-${gCounter}`;
      const findingId = `find-corr-${fCounter}`;

      const edges: CorrelationEdge[] = [
        {
          fromEvidenceId: call.evidenceId,
          toEvidenceId: exactMatch.evidenceId,
          relationship: `Frontend ${call.method} ${call.path} invokes backend handler`,
          mappingMethod: 'exact_path_method',
        },
        {
          fromEvidenceId: exactMatch.evidenceId,
          toEvidenceId: sqlRef.evidenceId,
          relationship: `Handler queries table "${sqlRef.tableName}"`,
          mappingMethod: 'handler_to_migration',
        },
        {
          fromEvidenceId: sqlRef.evidenceId,
          toEvidenceId: tableDecl.evidenceId,
          relationship: `Column(s) [${missingCols.join(', ')}] missing from migration (${tableDecl.columns.join(', ')})`,
          mappingMethod: 'handler_to_migration',
        },
      ];

      const evidenceIds = [
        call.evidenceId,
        exactMatch.evidenceId,
        sqlRef.evidenceId,
        tableDecl.evidenceId,
      ];

      correlationGroups.push({
        id: groupId,
        scanId: input.scanId,
        title: `Cross-layer schema drift on ${call.method} ${call.path} -> ${sqlRef.tableName}`,
        explanation: `Frontend (${call.filePath}) calls ${call.method} ${call.path}, which routes to ${exactMatch.filePath}. That handler references column(s) "${missingCols.join(', ')}" on table "${sqlRef.tableName}", whereas ${tableDecl.filePath} defines [${tableDecl.columns.join(', ')}].`,
        confidence: 'high',
        status: 'confirmed',
        findingIds: [findingId],
        evidenceIds,
        edges,
      });

      findings.push({
        id: findingId,
        scanId: input.scanId,
        engine: 'correlator',
        engineVersion: '1.0.0',
        ruleId: 'DB-COLUMN-DRIFT',
        category: 'database',
        title: `Handler for ${call.method} ${call.path} queries missing column "${missingCols.join(', ')}" on "${sqlRef.tableName}"`,
        description: `Cross-layer trace links ${call.filePath} -> ${exactMatch.filePath} -> ${tableDecl.filePath}. The SQL query references "${missingCols.join(', ')}" which is not declared in CREATE TABLE ${tableDecl.tableName}.`,
        severity: 'critical',
        confidence: 'high',
        status: 'confirmed',
        evidenceIds,
        recommendation: `Update the SQL query in ${exactMatch.filePath} to use a declared column (${tableDecl.columns.join(', ')}) or add a migration for "${missingCols.join(', ')}".`,
        filePath: exactMatch.filePath,
        lineStart: sqlRef.lineStart,
        lineEnd: sqlRef.lineEnd,
        correlationGroupId: groupId,
        timestamp: now,
      });
    }
  }

  return { findings, correlationGroups };
}

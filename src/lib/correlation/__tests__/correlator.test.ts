import { describe, it, expect } from 'vitest';
import { getDemoRepoSnapshot } from '@/lib/fixtures/demo-repo';
import { extractApiSurface } from '@/lib/analyzers/api-extractor';
import { analyzeSqlMigrations } from '@/lib/analyzers/sql-migrations';
import { correlateCrossLayer } from '@/lib/correlation/correlator';
import { computeCoverageAndScores } from '@/lib/reporting/coverage';

describe('correlateCrossLayer and coverage', () => {
  it('detects frontend/backend route mismatches and correlates matched handler SQL drift with migration', () => {
    const snapshot = getDemoRepoSnapshot();
    const api = extractApiSurface('scan-1', snapshot);
    const sql = analyzeSqlMigrations('scan-1', snapshot);

    const result = correlateCrossLayer({
      scanId: 'scan-1',
      frontendCalls: api.frontendCalls,
      backendRoutes: api.backendRoutes,
      tables: sql.tables,
      sqlRefs: sql.sqlRefs,
    });

    // Unmatched frontend call POST /api/profile
    const mismatchFinding = result.findings.find((f) => f.ruleId === 'API-ROUTE-MISMATCH');
    expect(mismatchFinding).toBeDefined();
    expect(mismatchFinding?.filePath).toBe('src/app/profile/page.tsx');

    // Correlated schema drift: POST /api/user/profile -> users.display_name vs migration users.full_name
    const schemaFinding = result.findings.find((f) => f.ruleId === 'DB-COLUMN-DRIFT');
    expect(schemaFinding).toBeDefined();
    expect(schemaFinding?.correlationGroupId).toBeTruthy();

    expect(result.correlationGroups.length).toBeGreaterThanOrEqual(1);
    const group = result.correlationGroups[0];
    expect(group.evidenceIds.length).toBeGreaterThanOrEqual(3);
    expect(group.edges.length).toBeGreaterThanOrEqual(2);
  });

  it('marks untested dimensions as not_assessed instead of returning 100%', () => {
    const coverage = computeCoverageAndScores(
      [
        {
          engine: 'secrets',
          version: '1.0.0',
          status: 'completed',
          durationMs: 5,
          findingsCount: 0,
          limitations: [],
        },
      ],
      [],
      { filesScanned: 10, totalBytes: 1024 },
    );

    const runtimeDim = coverage.dimensions.find((d) => d.key === 'runtime_ux');
    expect(runtimeDim?.state).toBe('not_assessed');
    expect(runtimeDim?.score).toBeNull();
  });
});

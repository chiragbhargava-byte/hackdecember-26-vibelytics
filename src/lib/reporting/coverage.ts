import type { CoverageDimension, CoverageSummary, EngineResult, Finding, Severity } from '@/lib/types/scan';

const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 35,
  high: 20,
  medium: 10,
  low: 4,
  info: 0,
};

function scoreFromFindings(findings: Finding[]): number {
  const totalPenalty = findings.reduce((acc, f) => acc + SEVERITY_PENALTY[f.severity], 0);
  return Math.max(0, 100 - totalPenalty);
}

export function computeCoverageAndScores(
  engines: EngineResult[],
  findings: Finding[],
  stats: { filesScanned: number; totalBytes: number },
): CoverageSummary {
  const secretsEngine = engines.find((e) => e.engine === 'secrets');
  const apiEngine = engines.find((e) => e.engine === 'api-extractor');
  const sqlEngine = engines.find((e) => e.engine === 'sql-migrations');

  const dimensions: CoverageDimension[] = [
    {
      key: 'secrets',
      label: 'Secrets & Env Hygiene',
      state: secretsEngine?.status === 'completed' ? 'checked' : 'not_assessed',
      score:
        secretsEngine?.status === 'completed'
          ? scoreFromFindings(findings.filter((f) => f.category === 'secrets'))
          : null,
      note:
        secretsEngine?.status === 'completed'
          ? 'Static pattern & client env exposure scan completed.'
          : 'Secrets analyzer did not run.',
    },
    {
      key: 'api_contract',
      label: 'Frontend / Backend API Contract',
      state: apiEngine?.status === 'completed' ? 'checked' : 'not_assessed',
      score:
        apiEngine?.status === 'completed'
          ? scoreFromFindings(findings.filter((f) => f.category === 'api_contract'))
          : null,
      note:
        apiEngine?.status === 'completed'
          ? 'Static route & fetch/axios extraction completed.'
          : 'API extractor did not run.',
    },
    {
      key: 'database',
      label: 'SQL Migrations & Schema Drift',
      state:
        sqlEngine?.status === 'completed'
          ? 'checked'
          : sqlEngine?.status === 'partial'
            ? 'partial'
            : 'not_assessed',
      score:
        sqlEngine && sqlEngine.status !== 'not_assessed' && sqlEngine.status !== 'failed'
          ? scoreFromFindings(findings.filter((f) => f.category === 'database'))
          : null,
      note:
        sqlEngine?.limitations[0] ?? 'SQL migration parser did not run.',
    },
    {
      key: 'runtime_ux',
      label: 'Runtime Browser & Lighthouse UX',
      state: 'not_assessed',
      score: null,
      note: 'Not assessed in 6-hour static source MVP (no live URL browser execution).',
    },
  ];

  const scored = dimensions.filter((d) => d.score !== null).map((d) => d.score as number);
  const overallScore =
    scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;

  const limitations = engines.flatMap((e) => e.limitations);

  return {
    overallScore,
    dimensions,
    filesScanned: stats.filesScanned,
    totalBytes: stats.totalBytes,
    limitations: Array.from(new Set(limitations)),
  };
}

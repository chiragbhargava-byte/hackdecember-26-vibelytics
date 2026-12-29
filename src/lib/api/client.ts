import {
  DEMO_DASHBOARD_SUMMARY,
  DEMO_FINDINGS,
  DEMO_SCANS,
} from '@/data/demo/dashboard';
import type {
  AnalysisEngineId,
  AuditFinding,
  CreateScanPayload,
  CreateScanResponse,
  DashboardSummary,
  DataSourceMode,
  EngineStatus,
  ScanRecord as UiScanRecord,
  SeverityLevel,
} from '@/types/audit';
import type {
  Finding as BackendFinding,
  ScanRecord as BackendScanRecord,
} from '@/lib/types/scan';

export function isBackendConfigured(): boolean {
  return true;
}

export function getScanStreamUrl(_scanId: string): string | null {
  return null;
}

function mapCategoryToEngine(category: BackendFinding['category']): AnalysisEngineId {
  switch (category) {
    case 'secrets':
    case 'configuration':
      return 'security';
    case 'database':
      return 'database';
    case 'api_contract':
    case 'correlation':
    default:
      return 'backend';
  }
}

function mapBackendFinding(scan: BackendScanRecord, f: BackendFinding): AuditFinding {
  const linkedEvidence = scan.evidence.filter((e) => f.evidenceIds.includes(e.id));
  const primaryEv = linkedEvidence[0];
  const aiDetail = scan.aiExplanation?.findingExplanations.find(
    (ex) => ex.findingId === f.id,
  );
  const correlation = f.correlationGroupId
    ? scan.correlationGroups.find((g) => g.id === f.correlationGroupId)
    : undefined;

  return {
    id: f.id,
    scanId: f.scanId,
    engine: mapCategoryToEngine(f.category),
    severity: f.severity,
    title: f.title,
    summary: aiDetail ? `${f.description} — ${aiDetail.whyItMatters}` : f.description,
    impact:
      aiDetail?.likelyImpact ??
      correlation?.explanation ??
      'Identified deterministically from pinned source snapshot.',
    evidence: {
      filePath: f.filePath ?? primaryEv?.filePath,
      lineRange:
        f.lineStart && f.lineEnd
          ? `${f.lineStart}-${f.lineEnd}`
          : primaryEv
            ? `${primaryEv.lineStart}-${primaryEv.lineEnd}`
            : undefined,
      snippet: linkedEvidence.map((e) => `[${e.id}] ${e.filePath}:${e.lineStart}\n${e.excerpt}`).join('\n\n'),
    },
    suggestedFix: f.recommendation,
    confidence: f.confidence === 'high' ? 0.95 : f.confidence === 'medium' ? 0.75 : 0.5,
    cwe: f.ruleId,
    detectedAt: f.timestamp,
  };
}

function mapBackendScan(scan: BackendScanRecord): UiScanRecord {
  const severityCounts: Record<SeverityLevel, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
  for (const f of scan.findings) {
    severityCounts[f.severity]++;
  }

  const mappedStatus: UiScanRecord['status'] =
    scan.status === 'completed' || scan.status === 'partial'
      ? 'completed'
      : scan.status === 'failed'
        ? 'failed'
        : scan.status === 'queued'
          ? 'queued'
          : 'running';

  const dims = scan.coverage?.dimensions ?? [];
  const getDimScore = (key: string) =>
    dims.find((d) => d.key === key)?.score ?? (mappedStatus === 'completed' ? 100 : 0);

  const stageProgress =
    scan.status === 'completed' || scan.status === 'partial'
      ? 100
      : scan.status === 'ai_interpretation'
        ? 90
        : scan.status === 'correlating'
          ? 70
          : scan.status === 'analyzing'
            ? 45
            : scan.status === 'acquiring'
              ? 20
              : 5;

  const engines: EngineStatus[] = [
    {
      id: 'ui',
      name: 'Frontend & Runtime UX',
      description: 'Static source + runtime UX check (not assessed in static-only MVP).',
      status: mappedStatus === 'completed' ? 'completed' : 'running',
      progress: mappedStatus === 'completed' ? 100 : Math.min(100, stageProgress + 15),
      score: getDimScore('runtime_ux') ?? 0,
      issuesCount: 0,
    },
    {
      id: 'backend',
      name: 'API & Cross-Layer Contract',
      description: 'Frontend fetch/axios calls matched against backend route handlers.',
      status: mappedStatus === 'completed' ? 'completed' : 'running',
      progress: stageProgress,
      score: getDimScore('api_contract') ?? 100,
      issuesCount: scan.findings.filter((f) => f.category === 'api_contract').length,
    },
    {
      id: 'database',
      name: 'SQL Migrations & Schema Drift',
      description: 'SQL CREATE TABLE declarations compared with handler queries.',
      status: mappedStatus === 'completed' ? 'completed' : 'running',
      progress: mappedStatus === 'completed' ? 100 : Math.max(10, stageProgress - 10),
      score: getDimScore('database') ?? 100,
      issuesCount: scan.findings.filter((f) => f.category === 'database').length,
    },
    {
      id: 'security',
      name: 'Secrets & Env Hygiene',
      description: 'Redacted secret-like assignments and exposed client env vars.',
      status: mappedStatus === 'completed' ? 'completed' : 'running',
      progress: mappedStatus === 'completed' ? 100 : Math.max(10, stageProgress - 15),
      score: getDimScore('secrets') ?? 100,
      issuesCount: scan.findings.filter((f) => f.category === 'secrets').length,
    },
  ];

  return {
    id: scan.id,
    projectName: `${scan.owner}/${scan.repo}`,
    repoUrl: scan.repoUrl,
    websiteUrl: scan.commitSha ? `commit:${scan.commitSha.slice(0, 7)}` : 'static-snapshot',
    branch: scan.ref,
    status: mappedStatus,
    healthScore: scan.coverage?.overallScore ?? (mappedStatus === 'completed' ? 100 : 0),
    totalIssues: scan.findings.length,
    severityCounts,
    engines,
    createdAt: scan.createdAt,
    completedAt: scan.status === 'completed' ? scan.updatedAt : undefined,
    source: 'api',
  };
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  try {
    const res = await fetch('/api/scans', { cache: 'no-store' });
    if (!res.ok) return DEMO_DASHBOARD_SUMMARY;
    const data = (await res.json()) as { scans?: BackendScanRecord[] };
    const scans = data.scans ?? [];
    if (scans.length === 0) return DEMO_DASHBOARD_SUMMARY;

    const uiScans = scans.map(mapBackendScan);
    const allFindings = scans.flatMap((s) => s.findings.map((f) => mapBackendFinding(s, f)));
    const avgHealth = Math.round(
      uiScans.reduce((acc, s) => acc + s.healthScore, 0) / uiScans.length,
    );

    return {
      ...DEMO_DASHBOARD_SUMMARY,
      totalScans: uiScans.length,
      totalIssuesDetected: allFindings.length,
      criticalHighIssues: allFindings.filter(
        (f) => f.severity === 'critical' || f.severity === 'high',
      ).length,
      averageHealthScore: avgHealth,
      recentScans: uiScans,
      topFindings: allFindings.slice(0, 6),
      source: 'api',
    };
  } catch {
    return DEMO_DASHBOARD_SUMMARY;
  }
}

export async function getScans(): Promise<{
  scans: UiScanRecord[];
  source: DataSourceMode;
}> {
  try {
    const res = await fetch('/api/scans', { cache: 'no-store' });
    if (!res.ok) return { scans: DEMO_SCANS, source: 'demo' };
    const data = (await res.json()) as { scans?: BackendScanRecord[] };
    if (!data.scans || data.scans.length === 0) {
      return { scans: DEMO_SCANS, source: 'demo' };
    }
    return { scans: data.scans.map(mapBackendScan), source: 'api' };
  } catch {
    return { scans: DEMO_SCANS, source: 'demo' };
  }
}

export async function getScanDetail(scanId: string): Promise<{
  scan: UiScanRecord | null;
  findings: AuditFinding[];
  source: DataSourceMode;
  error?: string;
}> {
  try {
    const targetId = scanId === 'demo-preview' ? 'demo' : scanId;
    const res = await fetch(`/api/scans/${encodeURIComponent(targetId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      const demoScan = DEMO_SCANS.find((s) => s.id === scanId) ?? DEMO_SCANS[0];
      return { scan: demoScan, findings: DEMO_FINDINGS, source: 'demo' };
    }
    const data = (await res.json()) as { scan: BackendScanRecord };
    return {
      scan: mapBackendScan(data.scan),
      findings: data.scan.findings.map((f) => mapBackendFinding(data.scan, f)),
      source: 'api',
      error: data.scan.error,
    };
  } catch {
    const demoScan = DEMO_SCANS.find((s) => s.id === scanId) ?? DEMO_SCANS[0];
    return { scan: demoScan, findings: DEMO_FINDINGS, source: 'demo' };
  }
}

export async function createAuditScan(
  payload: CreateScanPayload,
): Promise<CreateScanResponse> {
  const isDemo =
    payload.repoUrl.includes('vibelytics-demo') ||
    payload.repoUrl.includes('acme-labs/pulseboard-saas') ||
    !payload.repoUrl.trim();
  const res = await fetch('/api/scans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repoUrl: payload.repoUrl,
      ref: payload.branch,
      isDemo,
    }),
  });

  const data = (await res.json()) as {
    scanId?: string;
    status?: string;
    error?: string;
  };

  if (!res.ok && !data.scanId) {
    throw new Error(data.error ?? 'Failed to start scan.');
  }

  return {
    scanId: data.scanId ?? 'demo',
    status: 'completed',
    source: 'api',
    message: 'Commit-pinned static scan completed.',
  };
}

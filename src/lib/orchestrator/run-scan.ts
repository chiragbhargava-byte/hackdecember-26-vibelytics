import type { ScanRecord } from '@/lib/types/scan';
import { createScanRecord, getScanRecord, updateScanRecord } from '@/lib/store/scan-store';
import { parseGitHubRepoUrl } from '@/lib/github/url-parser';
import { fetchBoundedSnapshot } from '@/lib/github/snapshot';
import { DEMO_REPO_URL, getDemoRepoSnapshot } from '@/lib/fixtures/demo-repo';
import { runDiscovery } from '@/lib/analyzers/discovery';
import { runSecretsAnalyzer } from '@/lib/analyzers/secrets';
import { extractApiSurface } from '@/lib/analyzers/api-extractor';
import { analyzeSqlMigrations } from '@/lib/analyzers/sql-migrations';
import { correlateCrossLayer } from '@/lib/correlation/correlator';
import { computeCoverageAndScores } from '@/lib/reporting/coverage';
import { generateAiExplanation } from '@/lib/ai/gemma-explainer';

export interface StartScanOptions {
  ref?: string;
  isDemo?: boolean;
  scanId?: string;
  background?: boolean;
}

export async function startScan(
  repoUrl: string,
  options: StartScanOptions = {},
): Promise<ScanRecord> {
  const isDemo = Boolean(
    options.isDemo ||
      repoUrl.trim() === DEMO_REPO_URL ||
      repoUrl.includes('acme-labs/pulseboard-saas'),
  );

  let owner = 'vibelytics-demo';
  let repo = 'pulseboard-ai';
  let canonicalUrl = DEMO_REPO_URL;
  let ref: string | undefined = options.ref;

  if (!isDemo) {
    const parsed = parseGitHubRepoUrl(repoUrl);
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    owner = parsed.owner;
    repo = parsed.repo;
    canonicalUrl = parsed.canonicalUrl;
    ref = options.ref || parsed.ref;
  }

  const record = createScanRecord({
    id: options.scanId,
    repoUrl: canonicalUrl,
    owner,
    repo,
    ref: ref ?? 'default',
    isDemo,
  });

  const execute = async (): Promise<ScanRecord> => {
    try {
    updateScanRecord(record.id, {
      status: 'acquiring',
      currentStep: 'Resolving commit SHA and fetching bounded snapshot',
    });

    const snapshot = isDemo
      ? getDemoRepoSnapshot()
      : await fetchBoundedSnapshot({ owner, repo, ref });

    updateScanRecord(record.id, {
      commitSha: snapshot.commitSha,
      ref: snapshot.ref,
      status: 'analyzing',
      currentStep: 'Running deterministic code analyzers',
    });

    const discovery = runDiscovery(snapshot);
    const secrets = runSecretsAnalyzer(record.id, snapshot);
    const api = extractApiSurface(record.id, snapshot);
    const sql = analyzeSqlMigrations(record.id, snapshot);

    updateScanRecord(record.id, {
      status: 'correlating',
      currentStep: 'Correlating frontend requests, backend routes, and SQL migrations',
      frameworks: discovery.frameworks,
      packageManagers: discovery.packageManagers,
    });

    const correlated = correlateCrossLayer({
      scanId: record.id,
      frontendCalls: api.frontendCalls,
      backendRoutes: api.backendRoutes,
      tables: sql.tables,
      sqlRefs: sql.sqlRefs,
    });

    const allFindings = [
      ...secrets.findings,
      ...api.findings,
      ...sql.findings,
      ...correlated.findings,
    ];
    const allEvidence = [
      ...secrets.evidence,
      ...api.evidence,
      ...sql.evidence,
    ];

    const engines = [
      discovery.engine,
      secrets.engine,
      api.engine,
      sql.engine,
      {
        engine: 'correlator',
        version: '1.0.0',
        status: 'completed' as const,
        durationMs: 2,
        findingsCount: correlated.findings.length,
        limitations: [],
      },
    ];

    const coverage = computeCoverageAndScores(engines, allFindings, {
      filesScanned: snapshot.files.length,
      totalBytes: snapshot.totalBytes,
    });
    if (snapshot.warnings.length > 0) {
      coverage.limitations = Array.from(new Set([...coverage.limitations, ...snapshot.warnings]));
    }

    updateScanRecord(record.id, {
      status: 'ai_interpretation',
      currentStep: 'Generating evidence-grounded Gemma 4 explanation',
      engines,
      findings: allFindings,
      evidence: allEvidence,
      correlationGroups: correlated.correlationGroups,
      coverage,
    });

    const aiExplanation = await generateAiExplanation({
      repoFullName: `${owner}/${repo}`,
      commitSha: snapshot.commitSha,
      findings: allFindings.map((f) => ({
        id: f.id,
        ruleId: f.ruleId,
        title: f.title,
        severity: f.severity,
        confidence: f.confidence,
        status: f.status,
        evidenceIds: f.evidenceIds,
        filePath: f.filePath,
      })),
      evidence: allEvidence.map((e) => ({
        id: e.id,
        type: e.type,
        filePath: e.filePath,
        lineStart: e.lineStart,
        lineEnd: e.lineEnd,
        excerpt: e.excerpt,
      })),
      correlationGroups: correlated.correlationGroups.map((g) => ({
        id: g.id,
        title: g.title,
        explanation: g.explanation,
        evidenceIds: g.evidenceIds,
      })),
    });

    const completed = updateScanRecord(record.id, {
      status: 'completed',
      currentStep: 'Scan complete',
      aiExplanation,
    });

    return completed!;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Scan failed unexpectedly.';
      const failed = updateScanRecord(record.id, {
        status: 'failed',
        currentStep: 'Scan failed',
        error: message,
      });
      return failed!;
    }
  };

  if (options.background) {
    void execute();
    return record;
  }

  return execute();
}

export async function ensureDemoScan(): Promise<ScanRecord> {
  const existing = getScanRecord('demo');
  if (existing && existing.status === 'completed') {
    return existing;
  }
  return startScan(DEMO_REPO_URL, { isDemo: true, scanId: 'demo' });
}

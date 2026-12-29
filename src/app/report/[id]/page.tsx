import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KagiHeader } from '@/components/KagiHeader';
import { CoverageBadge, SeverityBadge, StatusBadge } from '@/components/SeverityBadge';
import { getScanRecord } from '@/lib/store/scan-store';
import { ensureDemoScan } from '@/lib/orchestrator/run-scan';

export const dynamic = 'force-dynamic';

export default async function AuditReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scan = id === 'demo' ? await ensureDemoScan() : getScanRecord(id);

  if (!scan) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <KagiHeader active="report" scanId={id} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-lg py-xl flex flex-col gap-xl">
        {/* Report Header */}
        <section className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-wrap items-center justify-between gap-lg">
          <div className="flex flex-col gap-xs">
            <div className="flex flex-wrap items-center gap-sm">
              <span className="px-md py-xs rounded-full bg-overlay text-on-surface-strong font-label text-[12px] font-semibold">
                {scan.isDemo ? 'Seeded Demo Repo' : 'Public GitHub Repo'}
              </span>
              <span className="px-md py-xs rounded-full bg-surface-container border border-outline font-body text-[12px] text-on-surface-variant tabular-nums">
                Commit {scan.commitSha ? scan.commitSha.slice(0, 7) : 'N/A'} · {scan.ref}
              </span>
              {scan.frameworks.map((fw) => (
                <span
                  key={fw}
                  className="px-md py-xs rounded-full bg-background border border-outline font-body text-[12px] text-on-surface-variant"
                >
                  {fw}
                </span>
              ))}
            </div>
            <h1 className="font-headline text-[28px] font-semibold text-on-surface-strong">
              {scan.owner}/{scan.repo}
            </h1>
            <p className="font-body text-[14px] text-on-surface-variant">
              Scanned {scan.coverage?.filesScanned ?? 0} files ({scan.coverage?.totalBytes ?? 0} bytes) ·{' '}
              {scan.findings.length} finding(s) · {scan.correlationGroups.length} correlation chain(s)
            </p>
          </div>

          <div className="flex items-center gap-md">
            <div className="bg-background rounded-xl px-lg py-md border border-outline text-center">
              <div className="font-body text-[12px] text-on-surface-variant">Assessed Score</div>
              <div className="font-headline text-[32px] font-semibold text-on-surface-strong tabular-nums">
                {scan.coverage?.overallScore !== null && scan.coverage?.overallScore !== undefined
                  ? `${scan.coverage.overallScore}%`
                  : 'N/A'}
              </div>
            </div>
            <Link
              href={`/report/${id}/evidence`}
              className="inline-flex items-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-lg py-md rounded-full hover:opacity-90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                fact_check
              </span>
              Inspect All Evidence ({scan.evidence.length})
            </Link>
          </div>
        </section>

        {/* Gemma 4 Explanation */}
        {scan.aiExplanation && (
          <section className="bg-overlay-strong rounded-xl p-lg border border-outline flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter">
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">
                  auto_awesome
                </span>
                <h2 className="font-headline text-[20px] font-semibold text-on-surface-strong">
                  Gemma 4 Evidence-Grounded Summary
                </h2>
              </div>
              <span className="px-md py-xs rounded-full bg-background border border-outline font-label text-[12px] font-semibold text-on-surface-variant">
                {scan.aiExplanation.source === 'gemma4'
                  ? `Model: ${scan.aiExplanation.model}`
                  : 'Deterministic Fallback Active'}
              </span>
            </div>

            <p className="font-body text-[16px] leading-[1.6] text-on-surface">
              {scan.aiExplanation.executiveSummary}
            </p>

            {scan.aiExplanation.rootCauseHypotheses.length > 0 && (
              <div className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs">
                <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                  Root Cause Hypotheses
                </span>
                <ul className="list-disc pl-5 font-body text-[14px] text-on-surface-variant flex flex-col gap-xs">
                  {scan.aiExplanation.rootCauseHypotheses.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Cross-Layer Correlation Groups */}
        {scan.correlationGroups.length > 0 && (
          <section className="flex flex-col gap-md">
            <h2 className="font-headline text-[24px] font-semibold text-on-surface-strong">
              Cross-Layer Correlation Chains
            </h2>
            <div className="flex flex-col gap-md">
              {scan.correlationGroups.map((group) => (
                <article
                  key={group.id}
                  className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter">
                    <h3 className="font-headline text-[18px] font-semibold text-on-surface-strong">
                      {group.title}
                    </h3>
                    <div className="flex items-center gap-xs">
                      <StatusBadge status={group.status} />
                      <span className="px-md py-xs rounded-full bg-background border border-outline font-label text-[12px] font-semibold text-on-surface-variant">
                        Confidence: {group.confidence}
                      </span>
                    </div>
                  </div>
                  <p className="font-body text-[14px] text-on-surface-variant">{group.explanation}</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-sm">
                    {group.edges.map((edge, idx) => (
                      <div
                        key={idx}
                        className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs"
                      >
                        <span className="font-label text-[12px] font-semibold text-primary uppercase">
                          Step {idx + 1} · {edge.mappingMethod}
                        </span>
                        <span className="font-body text-[13px] text-on-surface">{edge.relationship}</span>
                        <span className="font-body text-[11px] text-on-surface-variant">
                          {edge.fromEvidenceId} → {edge.toEvidenceId}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Findings List */}
        <section className="flex flex-col gap-md">
          <h2 className="font-headline text-[24px] font-semibold text-on-surface-strong">
            Deterministic Findings ({scan.findings.length})
          </h2>

          {scan.findings.length === 0 ? (
            <div className="bg-surface-container-low rounded-xl p-lg border border-outline font-body text-[14px] text-on-surface-variant">
              No deterministic findings were triggered for the assessed rules.
            </div>
          ) : (
            <div className="flex flex-col gap-sm">
              {scan.findings.map((finding) => (
                <Link
                  key={finding.id}
                  href={`/report/${id}/finding/${finding.id}`}
                  className="bg-surface-container-low rounded-xl p-lg border border-outline hover:bg-surface-container transition-colors duration-150 flex flex-col gap-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter">
                    <div className="flex flex-wrap items-center gap-xs">
                      <SeverityBadge severity={finding.severity} />
                      <StatusBadge status={finding.status} />
                      <span className="px-md py-xs rounded-full bg-background border border-outline font-label text-[12px] font-semibold text-on-surface-variant">
                        {finding.ruleId}
                      </span>
                    </div>
                    <span className="font-label text-[13px] font-semibold text-primary">
                      View Bug &amp; Fix →
                    </span>
                  </div>

                  <h3 className="font-headline text-[18px] font-semibold text-on-surface-strong">
                    {finding.title}
                  </h3>
                  <p className="font-body text-[14px] text-on-surface-variant">
                    {finding.description}
                  </p>
                  <div className="font-body text-[12px] text-on-surface-variant">
                    {finding.filePath
                      ? `${finding.filePath}:${finding.lineStart ?? 1}`
                      : 'Repository-level'}{' '}
                    · {finding.evidenceIds.length} evidence item(s)
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Coverage & Limitations */}
        {scan.coverage && (
          <section className="bg-surface-container rounded-xl p-lg border border-outline flex flex-col gap-md">
            <h2 className="font-headline text-[20px] font-semibold text-on-surface-strong">
              Coverage &amp; Limitations
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter">
              {scan.coverage.dimensions.map((dim) => (
                <div
                  key={dim.key}
                  className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs"
                >
                  <div className="flex items-center justify-between gap-xs">
                    <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                      {dim.label}
                    </span>
                    <CoverageBadge state={dim.state} />
                  </div>
                  <div className="font-headline text-[22px] font-semibold text-on-surface-strong tabular-nums">
                    {dim.score !== null ? `${dim.score}%` : '—'}
                  </div>
                  <p className="font-body text-[12px] text-on-surface-variant">{dim.note}</p>
                </div>
              ))}
            </div>

            {scan.coverage.limitations.length > 0 && (
              <div className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs">
                <span className="font-label text-[13px] font-semibold text-on-surface-strong">
                  Explicit Scanner Limitations
                </span>
                <ul className="list-disc pl-5 font-body text-[12px] text-on-surface-variant">
                  {scan.coverage.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

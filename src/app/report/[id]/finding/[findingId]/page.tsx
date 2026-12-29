import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KagiHeader } from '@/components/KagiHeader';
import { SeverityBadge, StatusBadge } from '@/components/SeverityBadge';
import { getScanRecord } from '@/lib/store/scan-store';
import { ensureDemoScan } from '@/lib/orchestrator/run-scan';

export const dynamic = 'force-dynamic';

export default async function BugReportFixPage({
  params,
}: {
  params: Promise<{ id: string; findingId: string }>;
}) {
  const { id, findingId } = await params;
  const scan = id === 'demo' ? await ensureDemoScan() : getScanRecord(id);

  if (!scan) {
    notFound();
  }

  const finding = scan.findings.find((f) => f.id === findingId);
  if (!finding) {
    notFound();
  }

  const linkedEvidence = scan.evidence.filter((e) => finding.evidenceIds.includes(e.id));
  const aiDetail = scan.aiExplanation?.findingExplanations.find(
    (ex) => ex.findingId === finding.id,
  );
  const correlation = finding.correlationGroupId
    ? scan.correlationGroups.find((g) => g.id === finding.correlationGroupId)
    : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <KagiHeader active="report" scanId={id} />

      <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl flex flex-col gap-lg">
        <div>
          <Link
            href={`/report/${id}`}
            className="font-label text-[14px] font-semibold text-primary hover:underline"
          >
            ← Back to Audit Report
          </Link>
        </div>

        {/* Finding Overview */}
        <section className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-md">
          <div className="flex flex-wrap items-center gap-xs">
            <SeverityBadge severity={finding.severity} />
            <StatusBadge status={finding.status} />
            <span className="px-md py-xs rounded-full bg-background border border-outline font-label text-[12px] font-semibold text-on-surface-variant">
              {finding.ruleId}
            </span>
            <span className="px-md py-xs rounded-full bg-background border border-outline font-body text-[12px] text-on-surface-variant">
              Confidence: {finding.confidence}
            </span>
          </div>

          <h1 className="font-headline text-[24px] sm:text-[28px] font-semibold text-on-surface-strong">
            {finding.title}
          </h1>

          <p className="font-body text-[16px] leading-[1.6] text-on-surface-variant">
            {finding.description}
          </p>

          {finding.filePath && (
            <div className="font-body text-[13px] text-on-surface-variant">
              Location: <code className="bg-surface-container px-sm py-xs rounded">{finding.filePath}:{finding.lineStart ?? 1}</code>
            </div>
          )}
        </section>

        {/* Gemma 4 Explanation */}
        {aiDetail && (
          <section className="bg-overlay-strong rounded-xl p-lg border border-outline flex flex-col gap-sm">
            <h2 className="font-headline text-[18px] font-semibold text-on-surface-strong">
              AI Explanation ({scan.aiExplanation?.source === 'gemma4' ? 'Gemma 4' : 'Deterministic Fallback'})
            </h2>
            <p className="font-body text-[14px] text-on-surface">
              <strong>Why it matters:</strong> {aiDetail.whyItMatters}
            </p>
            <p className="font-body text-[14px] text-on-surface">
              <strong>Likely impact:</strong> {aiDetail.likelyImpact}
            </p>
          </section>
        )}

        {/* Correlation Chain if linked */}
        {correlation && (
          <section className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-md">
            <h2 className="font-headline text-[18px] font-semibold text-on-surface-strong">
              Linked Cross-Layer Correlation
            </h2>
            <p className="font-body text-[14px] text-on-surface-variant">{correlation.explanation}</p>
          </section>
        )}

        {/* Recommended Fix */}
        <section className="bg-surface-container-high rounded-xl p-lg border border-outline flex flex-col gap-sm">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface-strong">
            Recommended Fix &amp; Verification
          </h2>
          <p className="font-body text-[15px] text-on-surface">{finding.recommendation}</p>
          {scan.aiExplanation && scan.aiExplanation.suggestedVerification.length > 0 && (
            <ul className="list-disc pl-5 font-body text-[13px] text-on-surface-variant pt-xs">
              {scan.aiExplanation.suggestedVerification.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          )}
        </section>

        {/* Source Evidence */}
        <section className="flex flex-col gap-md">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface-strong">
            Supporting Source Evidence ({linkedEvidence.length})
          </h2>
          {linkedEvidence.map((ev) => (
            <article
              key={ev.id}
              className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-sm"
            >
              <div className="flex items-center justify-between gap-gutter">
                <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                  {ev.id} · {ev.filePath}:{ev.lineStart}-{ev.lineEnd}
                </span>
                <span className="font-body text-[12px] text-on-surface-variant">{ev.type}</span>
              </div>
              <pre className="bg-inverse-surface text-on-primary rounded-lg p-md overflow-x-auto font-mono text-[13px] leading-[1.5]">
                <code>{ev.excerpt}</code>
              </pre>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

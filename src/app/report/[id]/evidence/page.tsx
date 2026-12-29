import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KagiHeader } from '@/components/KagiHeader';
import { getScanRecord } from '@/lib/store/scan-store';
import { ensureDemoScan } from '@/lib/orchestrator/run-scan';

export const dynamic = 'force-dynamic';

export default async function EvidenceInspectorPage({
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
      <KagiHeader active="evidence" scanId={id} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-lg py-xl flex flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter">
          <div>
            <Link
              href={`/report/${id}`}
              className="font-label text-[14px] font-semibold text-primary hover:underline"
            >
              ← Back to Audit Report
            </Link>
            <h1 className="font-headline text-[28px] font-semibold text-on-surface-strong mt-xs">
              Evidence Inspector ({scan.evidence.length} items)
            </h1>
            <p className="font-body text-[14px] text-on-surface-variant">
              {scan.owner}/{scan.repo} · Commit {scan.commitSha.slice(0, 7)} · All secret-like values redacted
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-md">
          {scan.evidence.map((ev) => (
            <article
              key={ev.id}
              id={ev.id}
              className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter">
                <div className="flex flex-wrap items-center gap-xs">
                  <span className="px-md py-xs rounded-full bg-overlay text-on-surface-strong font-label text-[12px] font-semibold">
                    {ev.id}
                  </span>
                  <span className="px-md py-xs rounded-full bg-background border border-outline font-label text-[12px] font-semibold text-on-surface-variant">
                    {ev.type}
                  </span>
                  <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                    {ev.filePath}:{ev.lineStart}-{ev.lineEnd}
                  </span>
                </div>
                <span className="font-body text-[12px] text-on-surface-variant">
                  Source: {ev.source}
                </span>
              </div>

              <pre className="bg-inverse-surface text-on-primary rounded-lg p-md overflow-x-auto font-mono text-[13px] leading-[1.5]">
                <code>{ev.excerpt}</code>
              </pre>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}

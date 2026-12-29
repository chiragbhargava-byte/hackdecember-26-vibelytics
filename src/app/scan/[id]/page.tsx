'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { KagiHeader } from '@/components/KagiHeader';
import type { ScanRecord } from '@/lib/types/scan';

const PIPELINE_STEPS = [
  { key: 'acquiring', label: '1. Commit-Pinned Snapshot Intake' },
  { key: 'analyzing', label: '2. Deterministic Static Analyzers' },
  { key: 'correlating', label: '3. Cross-Layer Route & SQL Correlation' },
  { key: 'ai_interpretation', label: '4. Gemma 4 Evidence Explanation' },
  { key: 'completed', label: '5. Report Ready' },
];

export default function ScanProgressPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const res = await fetch(`/api/scans/${params.id}`);
        if (!res.ok) {
          setError('Scan not found.');
          return;
        }
        const data = (await res.json()) as { scan: ScanRecord };
        if (!active) return;
        setScan(data.scan);
        if (data.scan.status === 'completed') {
          setTimeout(() => {
            if (active) router.push(`/report/${data.scan.id}`);
          }, 600);
        } else if (data.scan.status !== 'failed') {
          setTimeout(poll, 1000);
        }
      } catch {
        if (active) setError('Failed to fetch scan status.');
      }
    }
    poll();
    return () => {
      active = false;
    };
  }, [params.id, router]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <KagiHeader active="scanner" scanId={params.id} />

      <main className="flex-1 w-full max-w-4xl mx-auto px-lg py-xl flex flex-col gap-lg">
        <div className="bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter">
            <div>
              <h1 className="font-headline text-[24px] font-semibold text-on-surface-strong">
                {scan ? `${scan.owner}/${scan.repo}` : 'Loading scan...'}
              </h1>
              <p className="font-body text-[14px] text-on-surface-variant">
                {scan?.currentStep ?? 'Initializing worker pipeline...'}
              </p>
            </div>
            {scan?.commitSha && (
              <span className="px-md py-xs rounded-full bg-overlay text-on-surface-strong font-label text-[12px] font-semibold tabular-nums">
                SHA {scan.commitSha.slice(0, 7)}
              </span>
            )}
          </div>

          {error && (
            <div className="bg-[#FFE5E5] text-[#9B1C1C] border border-[#F8B4B4] rounded-lg p-md font-body text-[14px]">
              {error}
            </div>
          )}

          {scan?.error && (
            <div className="bg-[#FFE5E5] text-[#9B1C1C] border border-[#F8B4B4] rounded-lg p-md font-body text-[14px] flex flex-col gap-sm">
              <strong>Scan failed:</strong> {scan.error}
              <div>
                <Link href="/scan" className="underline font-semibold">
                  Return to Scanner
                </Link>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-sm pt-sm">
            {PIPELINE_STEPS.map((step, idx) => {
              const order = PIPELINE_STEPS.findIndex((s) => s.key === scan?.status);
              const done = scan?.status === 'completed' || (order !== -1 && idx < order);
              const current = scan?.status === step.key && scan?.status !== 'completed';
              return (
                <div
                  key={step.key}
                  className={`rounded-lg px-md py-sm border flex items-center justify-between ${
                    done
                      ? 'bg-surface-container-high border-outline text-on-surface-strong'
                      : current
                        ? 'bg-overlay-strong border-primary text-on-surface-strong'
                        : 'bg-background border-outline text-on-surface-variant'
                  }`}
                >
                  <span className="font-label text-[14px] font-semibold">{step.label}</span>
                  <span className="font-body text-[12px]">
                    {done ? 'Done' : current ? 'Running' : 'Pending'}
                  </span>
                </div>
              );
            })}
          </div>

          {scan?.status === 'completed' && (
            <div className="pt-sm flex justify-end">
              <Link
                href={`/report/${scan.id}`}
                className="inline-flex items-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-lg py-sm rounded-full"
              >
                Open Audit Report
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

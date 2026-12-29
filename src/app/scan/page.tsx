'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { KagiHeader } from '@/components/KagiHeader';
import type { ScanRecord } from '@/lib/types/scan';

const DEMO_URL = 'https://github.com/vibelytics-demo/pulseboard-ai';

export default function ScannerPage() {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = useState('');
  const [ref, setRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<ScanRecord[]>([]);

  useEffect(() => {
    fetch('/api/scans')
      .then((res) => res.json())
      .then((data: { scans?: ScanRecord[] }) => {
        if (Array.isArray(data.scans)) {
          setRecentScans(data.scans.slice(0, 5));
        }
      })
      .catch(() => {});
  }, []);

  async function launchScan(targetUrl: string, isDemo = false) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoUrl: targetUrl,
          ref: ref.trim() || undefined,
          isDemo,
        }),
      });
      const data = (await res.json()) as { scanId?: string; error?: string };
      if (!res.ok && !data.scanId) {
        setError(data.error ?? 'Failed to start scan.');
        setSubmitting(false);
        return;
      }
      router.push(`/scan/${data.scanId}`);
    } catch {
      setError('Network error while starting scan.');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <KagiHeader active="scanner" />

      <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl flex flex-col gap-xl">
        <section className="flex flex-col items-center text-center gap-lg">
          <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-container border border-outline text-on-surface-variant font-label text-[14px] font-semibold">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
            Zero-noise static code &amp; schema scanner
          </span>

          <h1 className="font-headline text-[32px] sm:text-[46px] leading-[1.13] font-semibold text-on-surface-strong text-balance max-w-3xl">
            Test your vibe-coded app before anyone else does.
          </h1>

          <p className="font-body text-[16px] leading-[1.75] text-on-surface-variant max-w-2xl">
            Paste a public GitHub repository URL. Vibelytics pins the commit SHA, fetches a bounded
            snapshot, correlates cross-layer evidence, and generates a grounded Gemma 4 report.
          </p>

          <div className="w-full bg-surface-container-low rounded-xl p-lg border border-outline text-left flex flex-col gap-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter">
              <h2 className="font-body text-[20px] text-on-surface-strong">Target repository</h2>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setRepoUrl(DEMO_URL);
                  launchScan(DEMO_URL, true);
                }}
                className="inline-flex items-center justify-center gap-xs bg-surface-container text-on-surface-variant font-label text-[14px] font-semibold px-md py-xs rounded-full border border-outline hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 disabled:opacity-60"
              >
                Try sample repo
              </button>
            </div>

            <form
              className="flex flex-col gap-md"
              onSubmit={(e) => {
                e.preventDefault();
                launchScan(repoUrl, false);
              }}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
                <label className="md:col-span-2 flex flex-col gap-xs">
                  <span className="font-label text-[14px] font-semibold text-on-surface-strong px-sm">
                    Public GitHub repository URL
                  </span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-md pointer-events-none"
                    >
                      code
                    </span>
                    <input
                      type="url"
                      required
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/owner/repository"
                      className="w-full bg-background text-on-surface font-body text-[14px] pl-10 pr-md py-md rounded-full border border-outline placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors duration-150"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-label text-[14px] font-semibold text-on-surface-strong px-sm">
                    Branch / ref (optional)
                  </span>
                  <input
                    type="text"
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                    placeholder="default branch"
                    className="w-full bg-background text-on-surface font-body text-[14px] px-md py-md rounded-full border border-outline placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors duration-150"
                  />
                </label>
              </div>

              {error && (
                <div
                  role="alert"
                  className="bg-[#FFE5E5] text-[#9B1C1C] border border-[#F8B4B4] rounded-lg px-md py-sm font-body text-[14px]"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-gutter pt-xs">
                <span className="font-body text-[12px] text-on-surface-variant">
                  Bounded static snapshot (max 200 files / 2 MB). Never executes repository code.
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-lg py-md rounded-full hover:opacity-90 transition-opacity duration-150 disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    radar
                  </span>
                  {submitting ? 'Scanning repository...' : 'Run Deterministic Scan'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Recent Scans */}
        <section className="flex flex-col gap-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[20px] font-semibold text-on-surface-strong">
              Recent Scans
            </h2>
            <Link
              href="/report/demo"
              className="font-label text-[14px] font-semibold text-primary hover:underline"
            >
              Open Demo Report
            </Link>
          </div>

          {recentScans.length === 0 ? (
            <div className="bg-surface-container-low rounded-lg p-lg border border-outline font-body text-[14px] text-on-surface-variant">
              No scans run yet in this session. Submit a public GitHub URL above or click &quot;Try sample repo&quot;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-sm">
              {recentScans.map((scan) => (
                <Link
                  key={scan.id}
                  href={scan.status === 'completed' ? `/report/${scan.id}` : `/scan/${scan.id}`}
                  className="bg-surface-container-low rounded-lg px-lg py-md border border-outline flex flex-wrap items-center justify-between gap-gutter hover:bg-surface-container transition-colors duration-150"
                >
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                      {scan.owner}/{scan.repo}
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Commit {scan.commitSha ? scan.commitSha.slice(0, 7) : 'pending'} · {scan.findings.length} findings
                    </span>
                  </div>
                  <span className="px-md py-xs rounded-full bg-surface-container border border-outline font-label text-[12px] font-semibold text-on-surface-variant uppercase">
                    {scan.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

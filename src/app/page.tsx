import Link from 'next/link';
import { KagiHeader } from '@/components/KagiHeader';

const CAPABILITIES = [
  {
    title: 'GitHub Repository Analysis',
    icon: 'code',
    body: 'Analyze public GitHub repositories and inspect source code at an immutable pinned commit SHA.',
  },
  {
    title: 'Automated Code Scanning',
    icon: 'manage_search',
    body: 'Detect exposed client environment variables, redacted secret-like values, frontend API calls, and backend routes.',
  },
  {
    title: 'Cross-Layer Intelligence',
    icon: 'hub',
    body: 'Connect frontend API requests, backend route handlers, and SQL migrations to uncover integration mismatches.',
  },
  {
    title: 'AI-Powered Root Cause Explanations',
    icon: 'auto_awesome',
    body: 'Gemma 4 explains validated findings, their likely impact, and safe verification steps — with deterministic fallback.',
  },
  {
    title: 'Evidence-Based Findings',
    icon: 'fact_check',
    body: 'Every finding includes inspectable evidence IDs, file paths, line ranges, severity, and confidence.',
  },
  {
    title: 'Coverage-Honest Reports',
    icon: 'summarize',
    body: 'See checked, partial, and not-assessed dimensions clearly — never fabricating scores for untested layers.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <KagiHeader active="landing" />

      <main className="flex-1 w-full max-w-6xl mx-auto px-lg py-xl flex flex-col gap-xl">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-center">
          <div className="lg:col-span-7 flex flex-col items-start gap-md">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-container border border-outline text-on-surface-variant font-label text-[14px] font-semibold">
              <span className="inline-block w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
              Deterministic Code Intelligence + Gemma 4
            </span>

            <h1 className="font-headline text-[32px] sm:text-[46px] leading-[1.13] font-semibold text-on-surface-strong text-balance">
              Don&apos;t just find bugs. Understand why they happen.
            </h1>

            <p className="font-body text-[16px] leading-[1.75] text-on-surface-variant max-w-prose">
              Analyze your public GitHub repository, detect potential issues, connect evidence across
              application layers, and get AI-powered explanations grounded in exact source lines.
            </p>

            <div className="flex flex-wrap items-center gap-gutter">
              <Link
                href="/scan"
                className="inline-flex items-center justify-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-lg py-md rounded-full hover:opacity-90 transition-opacity duration-150"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  radar
                </span>
                Start Analyzing
              </Link>
              <Link
                href="/report/demo"
                className="inline-flex items-center justify-center gap-xs bg-surface-container text-on-surface-variant font-label text-[14px] font-semibold px-lg py-md rounded-full border border-outline hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150"
              >
                View Sample Report
              </Link>
            </div>
          </div>

          {/* Sample Correlation Trace Preview */}
          <aside className="lg:col-span-5 bg-surface-container-low rounded-xl p-lg border border-outline flex flex-col gap-md">
            <div className="flex items-center justify-between gap-gutter">
              <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                Sample Correlation Trace
              </span>
              <span className="px-md py-xs rounded-full bg-overlay text-on-surface-strong font-body text-[12px] tabular-nums">
                Commit 7f3a9c2
              </span>
            </div>

            <div className="flex flex-col gap-sm">
              <div className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs">
                <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                  Frontend · src/app/settings/page.tsx
                </span>
                <span className="font-body text-[14px] text-on-surface-variant">
                  Sends POST /api/user/profile with display_name
                </span>
              </div>
              <div className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs">
                <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                  Backend · src/app/api/user/profile/route.ts
                </span>
                <span className="font-body text-[14px] text-on-surface-variant">
                  Executes UPDATE users SET display_name = $1
                </span>
              </div>
              <div className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs">
                <span className="font-label text-[14px] font-semibold text-on-surface-strong">
                  Migration · supabase/migrations/001_init.sql
                </span>
                <span className="font-body text-[14px] text-on-surface-variant">
                  Declares column &quot;full_name&quot; instead of &quot;display_name&quot;
                </span>
              </div>
            </div>

            <p className="font-body text-[12px] text-on-surface-variant">
              Gemma 4 explains validated evidence only — never inventing files, lines, or unverified claims.
            </p>
          </aside>
        </section>

        {/* Core Capabilities */}
        <section id="capabilities" className="flex flex-col gap-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-gutter">
            <h2 className="font-headline text-[24px] leading-[1.33] font-semibold text-on-surface-strong">
              Core Capabilities
            </h2>
            <span className="font-body text-[14px] text-on-surface-variant">
              Static inspection and cross-layer traceability
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter items-stretch">
            {CAPABILITIES.map((cap) => (
              <article
                key={cap.title}
                className="bg-surface-container-low rounded-lg p-lg border border-outline flex flex-col gap-sm h-full"
              >
                <div className="flex items-center justify-between gap-xs">
                  <h3 className="font-body text-[20px] leading-[1.4] text-on-surface-strong">
                    {cap.title}
                  </h3>
                  <span
                    className="material-symbols-outlined text-[20px] text-primary shrink-0"
                    aria-hidden="true"
                  >
                    {cap.icon}
                  </span>
                </div>
                <p className="font-body text-[14px] leading-[1.43] text-on-surface-variant">
                  {cap.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="bg-surface-container rounded-xl p-lg border border-outline flex flex-col gap-lg"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-gutter">
            <h2 className="font-headline text-[24px] leading-[1.33] font-semibold text-on-surface-strong">
              How It Works
            </h2>
            <span className="font-body text-[14px] text-on-surface-variant">
              Four deterministic stages from snapshot to explanation
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter items-stretch">
            {[
              ['Step 1', 'Paste a public GitHub repository URL and pin its commit SHA.'],
              ['Step 2', 'Scan bounded source files using deterministic analyzers.'],
              ['Step 3', 'Correlate evidence across frontend, backend, and SQL migrations.'],
              ['Step 4', 'Review Gemma 4 explanations, coverage, and exact source proof.'],
            ].map(([step, desc]) => (
              <div
                key={step}
                className="bg-background rounded-lg p-md border border-outline flex flex-col gap-xs h-full"
              >
                <span className="font-label text-[14px] font-semibold text-primary">{step}</span>
                <p className="font-body text-[14px] text-on-surface">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-overlay-strong rounded-xl p-xl border border-outline flex flex-col items-center text-center gap-md">
          <h2 className="font-headline text-[24px] leading-[1.33] font-semibold text-on-surface-strong max-w-2xl">
            Your code deserves more than a basic scan.
          </h2>
          <p className="font-body text-[16px] text-on-surface-variant">
            Understand your codebase with Vibelytics.
          </p>
          <Link
            href="/scan"
            className="inline-flex items-center justify-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-lg py-md rounded-full hover:opacity-90 transition-opacity duration-150"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              radar
            </span>
            Start Analyzing
          </Link>
        </section>
      </main>

      <footer className="w-full border-t border-outline bg-background">
        <div className="max-w-7xl mx-auto px-lg py-md flex flex-wrap items-center justify-between gap-gutter">
          <span className="font-body text-[12px] text-on-surface-variant">
            Vibelytics — Evidence-First Code Intelligence
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            Deterministic tools discover · Explicit rules connect · Gemma 4 explains
          </span>
        </div>
      </footer>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Globe,
  Monitor,
} from "lucide-react";
import { createRealWebsiteScan } from "@/lib/api/client";
import { validateGitHubRepo, validateWebsiteUrl } from "@/lib/validation";

const SUPABASE_AFTER_SNIPPET = `// src/app/api/admin/route.ts (server-only)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);`;

export function LandingPageView() {
  const router = useRouter();
  const urlInputRef = React.useRef<HTMLInputElement | null>(null);

  const [copiedFix, setCopiedFix] = React.useState(false);
  const [websiteUrl, setWebsiteUrl] = React.useState("");
  const [repoUrl, setRepoUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  function focusScanInput() {
    window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 250);
  }

  async function handleCopyFix() {
    try {
      await navigator.clipboard.writeText(SUPABASE_AFTER_SNIPPET);
      setCopiedFix(true);
      window.setTimeout(() => setCopiedFix(false), 1500);
    } catch {
      setCopiedFix(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const urlCheck = validateWebsiteUrl(websiteUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      setError(
        urlCheck.error ??
          "Enter a public website URL (e.g. https://your-app.vercel.app) to start the live scan."
      );
      urlInputRef.current?.focus();
      return;
    }

    let normalizedRepo: string | undefined;
    if (repoUrl.trim()) {
      const repoCheck = validateGitHubRepo(repoUrl);
      if (!repoCheck.valid) {
        setError(repoCheck.error ?? "Enter a valid GitHub repository URL.");
        return;
      }
      normalizedRepo = repoCheck.normalized;
    }

    setSubmitting(true);
    try {
      const response = await createRealWebsiteScan({
        websiteUrl: urlCheck.normalized,
        repoUrl: normalizedRepo,
      });

      const params = new URLSearchParams({
        scanId: response.scanId,
        url: urlCheck.normalized,
        ...(normalizedRepo ? { repo: normalizedRepo } : {}),
      });

      router.push(`/scan?${params.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start live scan.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#171717] antialiased selection:bg-[#171717] selection:text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#00000014] bg-[#FAFAFA]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-[6px] text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#171717] text-white">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-medium tracking-[-0.02em]">Vibelytics</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <a
              href="#checks"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Checks
            </a>
            <a
              href="#diff-example"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Real fixes
            </a>
            <a
              href="#test-build"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Live scan
            </a>
            <Link
              href="/dashboard"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/results"
              className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-3.5 py-1.5 text-[14px] font-normal text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-colors duration-150 hover:bg-[#EBEBEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] sm:px-4"
            >
              Sample report
            </Link>
            <a
              href="#test-build"
              onClick={focusScanInput}
              className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-[6px] bg-[#171717] px-3.5 py-1.5 text-[14px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA] sm:px-4"
            >
              Test your build
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-6 sm:pt-16">
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
            <div className="flex flex-col gap-6 pt-2 lg:col-span-6">
              <h1 className="text-[42px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[64px] sm:leading-[1]">
                Catch production bugs before your users do.
              </h1>
              <p className="max-w-prose text-[16px] font-normal leading-[1.5] text-[#4D4D4D] text-pretty">
                Vibelytics audits your live deployment and source repository together—checking
                Frontend, Backend, Database, Security &amp; SEO in one read-only pass.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#test-build"
                  onClick={focusScanInput}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-5 py-2 text-[16px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA]"
                >
                  <span>Test your build</span>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>

                <a
                  href="#checks"
                  className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-5 py-2 text-[16px] font-normal text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-colors duration-150 hover:bg-[#EBEBEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
                >
                  See what it checks
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[#00000014] pt-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium tabular-nums text-[#171717]">
                    5 layers
                  </span>
                  <span className="text-[12px] text-[#4D4D4D]">Live + source code</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium tabular-nums text-[#171717]">
                    ~18 sec
                  </span>
                  <span className="text-[12px] text-[#4D4D4D]">Bounded crawl pass</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium text-[#171717]">Zero SDK</span>
                  <span className="text-[12px] text-[#4D4D4D]">SSRF-guarded</span>
                </div>
              </div>
            </div>

            {/* Right Hero: Real Fix Diff Card */}
            <div className="lg:col-span-6">
              <article className="flex flex-col gap-4 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04),0_0_0_1px_rgb(250,250,250)]">
                <header className="flex items-center justify-between gap-3 border-b border-[#00000014] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-[4px] bg-[#912018]" aria-hidden="true" />
                    <h2 className="text-[15px] font-medium text-[#171717]">
                      Real fix: Supabase service key leak
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyFix}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-3 py-1 text-[14px] font-medium text-[#171717] transition-colors duration-150 hover:bg-[#EBEBEB]"
                  >
                    {copiedFix ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy fix</span>
                      </>
                    )}
                  </button>
                </header>

                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-[#912018]">
                      Before — exposed in browser bundle
                    </span>
                    <pre className="overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                      <code className="font-mono text-[12px] leading-relaxed text-[#171717]">{`// src/components/AdminPanel.tsx:14
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE!
);`}</code>
                    </pre>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-[#4D4D4D]">
                      After — isolated on server route
                    </span>
                    <pre className="overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                      <code className="font-mono text-[12px] leading-relaxed text-[#171717]">
                        {SUPABASE_AFTER_SNIPPET}
                      </code>
                    </pre>
                  </div>
                </div>

                <footer className="flex flex-col gap-1 border-t border-[#00000014] pt-3">
                  <span className="text-[14px] font-medium text-[#171717]">
                    What stopped breaking
                  </span>
                  <p className="text-[14px] leading-[1.5] text-[#4D4D4D]">
                    Visitors can no longer extract your service role key from client JavaScript or
                    bypass Row Level Security.
                  </p>
                </footer>
              </article>
            </div>
          </div>
        </section>

        {/* Section 2: Checks */}
        <section id="checks" className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-16 sm:px-6">
          <div className="flex flex-col gap-10">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="text-[32px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[56px] sm:leading-[1.04]">
                One live render check and four source-level passes.
              </h2>
              <p className="text-[16px] leading-[1.5] text-[#4D4D4D] text-pretty">
                Static linters miss runtime headers and layout shifts; live crawlers miss unindexed
                queries and leaked keys. Vibelytics correlates both in one pass.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <article className="flex h-full flex-col justify-between gap-6 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04),0_0_0_1px_rgb(250,250,250)] lg:col-span-7">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[6px] bg-[#EBEBEB] px-2 py-0.5 text-[12px] text-[#4D4D4D]">
                      Frontend · Live Render
                    </span>
                    <Monitor className="h-4 w-4 text-[#4D4D4D]" aria-hidden="true" />
                  </div>
                  <h3 className="text-[15px] font-medium text-[#171717]">
                    Viewport, headings &amp; visible page structure
                  </h3>
                  <p className="max-w-prose text-[14px] leading-[1.5] text-[#4D4D4D]">
                    Inspects the live rendered DOM in headless Chromium for missing viewport tags,
                    layout shifts on async components, console errors, and broken keyboard focus
                    states.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 1</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      SSRF-Guarded Crawl
                    </span>
                    <p className="text-[12px] leading-[1.33] text-[#4D4D4D]">
                      DNS validation, robots.txt &amp; internal page discovery.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 2</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      Headless Chromium
                    </span>
                    <p className="text-[12px] leading-[1.33] text-[#4D4D4D]">
                      Console logs, Paint API timings &amp; 390px overflow.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 3</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      Evidence &amp; Export
                    </span>
                    <p className="text-[12px] leading-[1.33] text-[#4D4D4D]">
                      Verified findings with JSON, CSV &amp; Markdown.
                    </p>
                  </div>
                </div>
              </article>

              <article className="flex h-full flex-col justify-between divide-y divide-[#00000014] rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04),0_0_0_1px_rgb(250,250,250)] lg:col-span-5">
                <div className="flex flex-col gap-1 pb-4">
                  <span className="text-[12px] text-[#4D4D4D]">Backend</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    HTTP errors, route handlers &amp; validation
                  </h3>
                  <p className="text-[14px] text-[#4D4D4D]">
                    Flags 5xx responses, framework header leaks, and unverified webhook signatures.
                  </p>
                </div>

                <div className="flex flex-col gap-1 py-4">
                  <span className="text-[12px] text-[#4D4D4D]">Database</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Schema files &amp; database access patterns
                  </h3>
                  <p className="text-[14px] text-[#4D4D4D]">
                    Audits SQL migrations for missing Row Level Security policies and unindexed
                    tenant queries.
                  </p>
                </div>

                <div className="flex flex-col gap-1 py-4">
                  <span className="text-[12px] text-[#4D4D4D]">Security</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Exposed key patterns &amp; security headers
                  </h3>
                  <p className="text-[14px] text-[#4D4D4D]">
                    Scans client bundles for service-role keys, wildcard CORS, and missing CSP
                    headers.
                  </p>
                </div>

                <div className="flex flex-col gap-1 pt-4">
                  <span className="text-[12px] text-[#4D4D4D]">SEO</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Titles, social previews &amp; crawl files
                  </h3>
                  <p className="text-[14px] text-[#4D4D4D]">
                    Verifies viewport meta tags, canonical URLs, Open Graph tags, and sitemaps.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 3: Diff Example */}
        <section
          id="diff-example"
          className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-16 sm:px-6"
        >
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <h2 className="text-[32px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[56px] sm:leading-[1.04]">
                No cryptic error codes. Just what broke and how to fix it.
              </h2>
              <p className="text-[16px] leading-[1.5] text-[#4D4D4D] text-pretty">
                Every finding names the exact file, line range, or HTTP header alongside what an
                attacker or user can actually do with it, plus a patch you can paste directly into
                your codebase.
              </p>
            </div>

            <div className="lg:col-span-7">
              <article className="flex flex-col gap-4 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04),0_0_0_1px_rgb(250,250,250)]">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00000014] pb-3">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[15px] font-medium text-[#171717]">
                      Example: missing Row Level Security policy
                    </h3>
                    <span className="font-mono text-[12px] text-[#4D4D4D]">
                      supabase/migrations/20261104_invoices.sql:1-12
                    </span>
                  </div>
                  <span className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] px-2 py-0.5 text-[12px] font-medium text-[#912018]">
                    Critical · Database
                  </span>
                </header>

                <p className="text-[14px] text-[#4D4D4D]">
                  RLS is enabled on <code className="font-mono text-[12px] text-[#171717]">public.invoices</code>,
                  but without a tenant policy any authenticated user can query another workspace&apos;s
                  rows over PostgREST.
                </p>

                <pre className="overflow-x-auto rounded-[6px] bg-[#FAFAFA] p-4">
                  <code className="font-mono text-[12px] leading-relaxed text-[#171717]">{`CREATE POLICY "Users can manage own invoices"
ON public.invoices
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);`}</code>
                </pre>
              </article>
            </div>
          </div>
        </section>

        {/* Section 4: Test Your Build Action Section */}
        <section
          id="test-build"
          className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-16 sm:px-6"
        >
          <article className="flex flex-col gap-6 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04),0_0_0_1px_rgb(250,250,250)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex max-w-2xl flex-col gap-2">
                <h2 className="text-[32px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[56px] sm:leading-[1.04]">
                  Ready to test your build?
                </h2>
                <p className="text-[16px] leading-[1.5] text-[#4D4D4D] text-pretty">
                  Submit any public website URL and optional GitHub repository to run all five
                  checks before you ship.
                </p>
              </div>
              <span className="shrink-0 rounded-[6px] bg-[#EBEBEB] px-2.5 py-1 text-[12px] text-[#4D4D4D]">
                Real HTTP crawl + headless Chromium
              </span>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label className="flex w-full flex-col gap-1.5">
                    <span className="text-[14px] font-medium text-[#171717]">
                      Public Website URL <span className="text-[#912018]">*</span>
                    </span>
                    <div className="relative flex items-center">
                      <Globe
                        className="pointer-events-none absolute left-3 h-4 w-4 text-[#71717B]"
                        aria-hidden="true"
                      />
                      <input
                        ref={urlInputRef}
                        id="url-input"
                        type="url"
                        inputMode="url"
                        placeholder="https://your-app.vercel.app"
                        value={websiteUrl}
                        onChange={(e) => {
                          setWebsiteUrl(e.target.value);
                          if (error) setError(null);
                        }}
                        className="w-full rounded-[6px] border border-[#00000014] bg-white py-2 pl-9 pr-3 text-[14px] text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] placeholder:text-[#71717B] transition-colors duration-150 focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717]"
                      />
                    </div>
                  </label>
                </div>

                <div className="md:col-span-4">
                  <label className="flex w-full flex-col gap-1.5">
                    <span className="text-[14px] font-medium text-[#171717]">
                      GitHub Repository <span className="font-normal text-[#4D4D4D]">(optional)</span>
                    </span>
                    <input
                      id="repo-input"
                      type="text"
                      placeholder="owner/repo or https://github.com/..."
                      value={repoUrl}
                      onChange={(e) => {
                        setRepoUrl(e.target.value);
                        if (error) setError(null);
                      }}
                      className="w-full rounded-[6px] border border-[#00000014] bg-white px-3 py-2 text-[14px] text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] placeholder:text-[#71717B] transition-colors duration-150 focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717]"
                    />
                  </label>
                </div>

                <div className="flex items-center md:col-span-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-4 py-2 text-[16px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA] disabled:opacity-60"
                  >
                    <span>{submitting ? "Starting scan..." : "Test your build"}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-[12px] text-[#4D4D4D]">
                  SSRF-protected · Respects robots.txt · Same-origin bounded crawl
                </span>
                {error && (
                  <p
                    role="alert"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#912018]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>
            </form>
          </article>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#00000014] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="flex flex-col gap-3 md:col-span-5">
              <Link href="/" className="inline-flex w-fit items-center gap-2.5 text-[#171717]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#171717] text-white">
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[15px] font-medium">Vibelytics</span>
              </Link>
              <p className="max-w-xs text-[14px] text-[#4D4D4D]">
                Codebase &amp; deployment auditor for Frontend, Backend, Database, Security &amp;
                SEO.
              </p>
              <span className="text-[12px] text-[#71717B]">
                Read-only · SSRF-guarded · Zero SDK required
              </span>
            </div>

            <div className="flex flex-col gap-3 md:col-span-2">
              <span className="text-[14px] font-medium text-[#171717]">Product</span>
              <ul className="flex flex-col gap-2 text-[14px] text-[#4D4D4D]">
                <li><a href="#checks" className="hover:text-[#171717]">Checks</a></li>
                <li><a href="#diff-example" className="hover:text-[#171717]">Diff example</a></li>
                <li><a href="#test-build" className="hover:text-[#171717]">Live scan</a></li>
                <li><Link href="/dashboard" className="hover:text-[#171717]">Dashboard</Link></li>
              </ul>
            </div>

            <div className="flex flex-col gap-3 md:col-span-3">
              <span className="text-[14px] font-medium text-[#171717]">Audit layers</span>
              <ul className="flex flex-col gap-2 text-[14px] text-[#4D4D4D]">
                <li><a href="#checks" className="hover:text-[#171717]">Frontend &amp; Core Web Vitals</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Backend &amp; Route Handlers</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Database &amp; RLS Policies</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Security &amp; SEO</a></li>
              </ul>
            </div>

            <div className="flex flex-col gap-3 md:col-span-2">
              <span className="text-[14px] font-medium text-[#171717]">Reports</span>
              <ul className="flex flex-col gap-2 text-[14px] text-[#4D4D4D]">
                <li><Link href="/results" className="hover:text-[#171717]">Latest report</Link></li>
                <li><Link href="/dashboard" className="hover:text-[#171717]">JSON &amp; ZIP export</Link></li>
                <li><a href="#test-build" className="hover:text-[#171717]">Run a scan</a></li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#00000014] pt-6 text-[12px] text-[#71717B]">
            <span>© 2026 Vibelytics. All rights reserved.</span>
            <span>Same-origin bounded crawl · No credentials stored</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

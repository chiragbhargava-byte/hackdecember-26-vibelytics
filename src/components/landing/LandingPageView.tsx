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
} from "lucide-react";
import { createRealWebsiteScan } from "@/lib/api/client";
import { validateGitHubRepo, validateWebsiteUrl } from "@/lib/validation";

type LayerId = "frontend" | "backend" | "database" | "security" | "seo";

const LAYER_TABS: Array<{ id: LayerId; label: string }> = [
  { id: "frontend", label: "Frontend" },
  { id: "backend", label: "Backend" },
  { id: "database", label: "Database" },
  { id: "security", label: "Security" },
  { id: "seo", label: "SEO" },
];

const LAYER_DETAILS: Record<
  LayerId,
  {
    eyebrow: string;
    title: string;
    description: string;
    checks: Array<{ label: string; tag: string; secondary?: boolean }>;
  }
> = {
  frontend: {
    eyebrow: "Live Render · HTML & Headless Chromium",
    title: "DOM structure, accessibility & performance",
    description:
      "Runs an SSRF-guarded crawl and inspects rendered DOM, console errors, Paint API timings, and 390px mobile overflow when Chromium is available.",
    checks: [
      { label: "Mobile 390px horizontal overflow & broken images", tag: "Chromium layout check" },
      { label: "Console errors, uncaught exceptions & TTFB / FCP / CLS", tag: "Console + Paint API" },
      { label: "Missing alt attributes, unlabeled inputs & duplicate IDs", tag: "DOM accessibility pass" },
    ],
  },
  backend: {
    eyebrow: "Live Network + GitHub Route Handlers",
    title: "API requests, route matching & CORS",
    description:
      "Logs XHR/fetch failures and CORS errors during page load, and correlates frontend calls against GitHub backend route handlers when a repo is provided.",
    checks: [
      { label: "Failed XHR/fetch API requests (4xx / 5xx) & CORS errors", tag: "Browser network log" },
      { label: "Frontend fetch/axios calls vs backend route declarations", tag: "Cross-layer contract" },
    ],
  },
  database: {
    eyebrow: "GitHub Repo · SQL Migrations & Queries",
    title: "Schema declarations & column drift",
    description:
      "Parses checked-in SQL CREATE TABLE migrations and compares them against literal SQL column references in backend handlers (marked not assessed if no repo is supplied).",
    checks: [
      { label: "Handler SQL queries referencing missing migration columns", tag: "DB-COLUMN-DRIFT", secondary: true },
      { label: "Cross-layer trace linking frontend request → handler → SQL", tag: "Migration vs query" },
    ],
  },
  security: {
    eyebrow: "Live Headers + GitHub Secrets",
    title: "Response headers, mixed content & leaked keys",
    description:
      "Checks HTTPS, CSP, HSTS, nosniff, Referrer-Policy, clickjacking headers, mixed content, and redacted secret patterns or NEXT_PUBLIC_* exposures in GitHub source.",
    checks: [
      { label: "Missing CSP, HSTS, X-Content-Type-Options & Referrer-Policy", tag: "Header inspection" },
      { label: "NEXT_PUBLIC_ secret-like env vars & hardcoded credentials", tag: "Redacted repo scan", secondary: true },
    ],
  },
  seo: {
    eyebrow: "Live Crawl · Metadata & Crawlability",
    title: "Titles, canonicals, Open Graph & robots.txt",
    description:
      "Verifies canonical link tags, H1 headings, responsive viewport meta, Open Graph social previews, and /robots.txt availability.",
    checks: [
      { label: "Canonical links, H1 structure & /robots.txt directives", tag: "Crawl verification" },
      { label: "Viewport meta & Open Graph (og:title / og:description)", tag: "DOM head audit" },
    ],
  },
};

const CSP_AFTER_SNIPPET = `// next.config.ts (server response header)
headers: async () => [{
  source: '/(.*)',
  headers: [{
    key: 'Content-Security-Policy',
    value: "default-src 'self'; frame-ancestors 'none';",
  }],
}]`;

export function LandingPageView() {
  const router = useRouter();
  const urlInputRef = React.useRef<HTMLInputElement | null>(null);

  const [activeLayer, setActiveLayer] = React.useState<LayerId>("frontend");
  const [copiedFix, setCopiedFix] = React.useState(false);
  const [websiteUrl, setWebsiteUrl] = React.useState("");
  const [repoUrl, setRepoUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  function focusScanInput() {
    window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 200);
  }

  async function handleCopyFix() {
    try {
      await navigator.clipboard.writeText(CSP_AFTER_SNIPPET);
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
      setError(urlCheck.error ?? "Enter a public website URL to start the scan.");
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

  const currentLayer = LAYER_DETAILS[activeLayer];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#171717] antialiased selection:bg-[#171717] selection:text-white">
      {/* Minimal Centered-Link Header */}
      <header className="sticky top-0 z-30 border-b border-[#00000014] bg-[#FAFAFA]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-6 px-5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[6px] text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#171717] text-white">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-medium tracking-[-0.02em]">Vibelytics</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <a
              href="#diff-story"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Example fix
            </a>
            <a
              href="#layer-explorer"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Five layers
            </a>
            <a
              href="#test-build"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Live scan
            </a>
          </nav>

          <a
            href="#test-build"
            onClick={focusScanInput}
            className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-[6px] bg-[#171717] px-4 py-1.5 text-[14px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
          >
            Test your build
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Centered Editorial Hero */}
        <section className="mx-auto flex max-w-4xl flex-col items-center gap-5 px-5 pb-10 pt-12 text-center sm:px-6 sm:pt-14">
          <span className="rounded-[6px] border border-[#00000014] bg-white px-3 py-1 text-[12px] text-[#4D4D4D]">
            Live URL + GitHub repository auditor
          </span>
          <h1 className="text-[40px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[60px] sm:leading-[1.02]">
            Audit your vibe-coded app before your users do.
          </h1>
          <p className="max-w-prose text-[16px] leading-[1.5] text-[#4D4D4D] text-pretty">
            Submit a live website URL and optional GitHub repository. Vibelytics tests Frontend,
            Backend, Database, Security &amp; SEO with Gemma AI explanations grounded in real
            collected evidence.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <a
              href="#test-build"
              onClick={focusScanInput}
              className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-5 py-2 text-[15px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D]"
            >
              <span>Test your build</span>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="#diff-story"
              className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-5 py-2 text-[15px] font-normal text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-colors duration-150 hover:bg-[#EBEBEB]"
            >
              Read sample fix
            </a>
          </div>
        </section>

        {/* Side-by-Side Diff Showcase */}
        <section id="diff-story" className="mx-auto max-w-5xl px-5 pb-12 sm:px-6">
          <article className="flex flex-col gap-4 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)]">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#00000014] pb-3">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[15px] font-medium text-[#171717]">
                  Example fix: missing Content-Security-Policy
                </h2>
                <span className="text-[12px] text-[#4D4D4D]">
                  Adds defense-in-depth against XSS and prevents unauthorized iframe embedding.
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyFix}
                className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-3 py-1 text-[13px] font-medium text-[#171717] transition-colors duration-150 hover:bg-[#EBEBEB]"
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

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-[#912018]">
                  Before — header not present on response
                </span>
                <pre className="h-full overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4">
                  <code className="font-mono text-[12px] leading-relaxed text-[#171717]">{`Rule: SEC-MISSING-CSP (medium)
Status: confirmed
content-security-policy: (not present)`}</code>
                </pre>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[#4D4D4D]">
                  After — restrict script &amp; frame origins
                </span>
                <pre className="h-full overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4">
                  <code className="font-mono text-[12px] leading-relaxed text-[#171717]">
                    {CSP_AFTER_SNIPPET}
                  </code>
                </pre>
              </div>
            </div>
          </article>
        </section>

        {/* Interactive Five-Layer Explorer */}
        <section
          id="layer-explorer"
          className="mx-auto max-w-5xl border-t border-[#00000014] px-5 py-12 sm:px-6"
        >
          <div className="mb-8 flex flex-col items-center gap-3 text-center">
            <h2 className="max-w-2xl text-[32px] font-normal leading-[1.06] tracking-[-0.05em] text-[#171717] text-balance sm:text-[48px]">
              Five real audit layers. Zero fabricated findings.
            </h2>
            <p className="max-w-prose text-[15px] text-[#4D4D4D]">
              Select a layer to inspect what Vibelytics verifies before you ship.
            </p>
          </div>

          <div
            className="mb-5 flex flex-wrap items-center justify-center gap-2"
            role="tablist"
            aria-label="Audit layers"
          >
            {LAYER_TABS.map((tab) => {
              const active = tab.id === activeLayer;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveLayer(tab.id)}
                  className={
                    active
                      ? "min-h-9 rounded-[6px] bg-[#171717] px-4 py-1.5 text-[14px] font-medium text-white transition-colors duration-150"
                      : "min-h-9 rounded-[6px] border border-[#00000014] bg-white px-4 py-1.5 text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:bg-[#EBEBEB]"
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <article
            role="tabpanel"
            className="rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)]"
          >
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
              <div className="flex flex-col gap-2 md:col-span-5">
                <span className="text-[12px] text-[#4D4D4D]">{currentLayer.eyebrow}</span>
                <h3 className="text-[15px] font-medium text-[#171717]">{currentLayer.title}</h3>
                <p className="text-[14px] leading-[1.5] text-[#4D4D4D]">
                  {currentLayer.description}
                </p>
              </div>
              <div className="divide-y divide-[#00000014] rounded-[6px] border border-[#00000014] bg-[#FAFAFA] md:col-span-7">
                {currentLayer.checks.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <span className="text-[14px] text-[#171717]">{item.label}</span>
                    <span
                      className={`text-[12px] ${
                        item.secondary ? "font-medium text-[#912018]" : "text-[#4D4D4D]"
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </section>

        {/* Test Your Build Callout */}
        <section
          id="test-build"
          className="mx-auto max-w-4xl border-t border-[#00000014] px-5 py-12 sm:px-6"
        >
          <article className="flex flex-col gap-5 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)] sm:p-6">
            <div className="flex flex-col items-center gap-1.5 text-center">
              <h2 className="text-[32px] font-normal leading-[1.06] tracking-[-0.05em] text-[#171717] sm:text-[44px]">
                Test your build
              </h2>
              <p className="max-w-prose text-[15px] text-[#4D4D4D]">
                Paste your deployed URL and optional GitHub repository to run an SSRF-protected
                5-layer audit.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                      className="w-full rounded-[6px] border border-[#00000014] bg-white py-2 pl-9 pr-3 text-[14px] text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] placeholder:text-[#71717B] focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717]"
                    />
                  </div>
                </label>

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
                    className="w-full rounded-[6px] border border-[#00000014] bg-white px-3 py-2 text-[14px] text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] placeholder:text-[#71717B] focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-[12px] text-[#4D4D4D]">
                  SSRF-protected · Respects robots.txt · ZIP &amp; JSON export
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-5 py-2 text-[15px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] disabled:opacity-60"
                >
                  <span>{submitting ? "Starting scan..." : "Start live scan"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#912018]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}
            </form>
          </article>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#00000014] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-8 px-5 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="flex flex-col gap-2.5 md:col-span-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-[6px] bg-[#171717] text-white">
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[15px] font-medium text-[#171717]">Vibelytics</span>
              </div>
              <p className="text-[13px] text-[#4D4D4D]">
                Passive website &amp; GitHub repository auditor for Frontend, Backend, Database,
                Security, and SEO.
              </p>
              <span className="text-[12px] text-[#71717B]">
                Read-only · SSRF-guarded · Zero SDK required
              </span>
            </div>

            <div className="flex flex-col gap-2 md:col-span-3">
              <span className="text-[13px] font-medium text-[#171717]">How a scan works</span>
              <div className="flex flex-col gap-1.5 text-[12px] text-[#4D4D4D]">
                <p>1. Bounded crawl — validates DNS, robots.txt &amp; same-origin routes.</p>
                <p>2. Browser &amp; source — captures headers, DOM, timings &amp; repo rules.</p>
                <p>3. Evidence &amp; export — maps findings with JSON, CSV &amp; ZIP.</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 md:col-span-3">
              <span className="text-[13px] font-medium text-[#171717]">Five audit layers</span>
              <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
                <li><a href="#layer-explorer" className="hover:text-[#171717]">Frontend &amp; Performance</a></li>
                <li><a href="#layer-explorer" className="hover:text-[#171717]">Backend &amp; APIs</a></li>
                <li><a href="#layer-explorer" className="hover:text-[#171717]">Database &amp; Schema</a></li>
                <li><a href="#layer-explorer" className="hover:text-[#171717]">Security &amp; Headers</a></li>
                <li><a href="#layer-explorer" className="hover:text-[#171717]">SEO &amp; Crawlability</a></li>
              </ul>
            </div>

            <div className="flex flex-col gap-2 md:col-span-2">
              <span className="text-[13px] font-medium text-[#171717]">Links</span>
              <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
                <li>
                  <a
                    href="https://github.com/chiragbhargava-byte/hackdecember-26-vibelytics"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#171717]"
                  >
                    GitHub Repository
                  </a>
                </li>
                <li><Link href="/results" className="hover:text-[#171717]">Latest report</Link></li>
                <li><Link href="/dashboard" className="hover:text-[#171717]">Scan history</Link></li>
                <li><a href="#test-build" className="hover:text-[#171717]">Test your build</a></li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#00000014] pt-5 text-[12px] text-[#71717B]">
            <span>© 2026 Vibelytics. Passive observation does not guarantee security.</span>
            <span>Same-origin bounded crawl · No credentials stored</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

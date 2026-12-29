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

const CSP_AFTER_SNIPPET = `// next.config.ts (example response header)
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
      setError(
        urlCheck.error ??
          "Enter a public website URL (e.g. https://example.com) to start the live scan."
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
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[6px] text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#171717] text-white">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-medium tracking-[-0.02em]">Vibelytics</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-5 md:flex">
            <a
              href="#checks"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Checks
            </a>
            <a
              href="#example-finding"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Example finding
            </a>
            <a
              href="#test-build"
              className="text-[14px] font-medium text-[#4D4D4D] transition-colors duration-150 hover:text-[#171717]"
            >
              Live scan
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/results"
              className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-3 py-1 text-[13px] font-normal text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-colors duration-150 hover:bg-[#EBEBEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
            >
              Latest report
            </Link>
            <a
              href="#test-build"
              onClick={focusScanInput}
              className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-[6px] bg-[#171717] px-3 py-1 text-[13px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA]"
            >
              Test your build
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-6 sm:pt-12">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-6">
              <h1 className="text-[40px] font-normal leading-[1.06] tracking-[-0.06em] text-[#171717] text-balance sm:text-[58px] sm:leading-[1.02]">
                Audit your vibe-coded app before your users do.
              </h1>
              <p className="max-w-prose text-[16px] font-normal leading-[1.5] text-[#4D4D4D] text-pretty">
                Submit a live website URL and optional GitHub repository. Vibelytics tests
                Frontend, Backend, Database, Security &amp; SEO with Gemma AI explanations grounded
                in real collected evidence.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="#test-build"
                  onClick={focusScanInput}
                  className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-5 py-2 text-[15px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA]"
                >
                  <span>Scan a website</span>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>

                <a
                  href="#checks"
                  className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-5 py-2 text-[15px] font-normal text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-colors duration-150 hover:bg-[#EBEBEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"
                >
                  See what it checks
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[#00000014] pt-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium tabular-nums text-[#171717]">
                    5 layers
                  </span>
                  <span className="text-[12px] text-[#4D4D4D]">Live URL + GitHub repo</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium tabular-nums text-[#171717]">
                    Gemma AI
                  </span>
                  <span className="text-[12px] text-[#4D4D4D]">Evidence-grounded</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium text-[#171717]">Read-only</span>
                  <span className="text-[12px] text-[#4D4D4D]">SSRF-guarded</span>
                </div>
              </div>
            </div>

            {/* Right Hero: Example Security Header Fix */}
            <div className="lg:col-span-6">
              <article className="flex flex-col gap-3.5 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)]">
                <header className="flex items-center justify-between gap-3 border-b border-[#00000014] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-[4px] bg-[#912018]" aria-hidden="true" />
                    <h2 className="text-[14px] font-medium text-[#171717]">
                      Example fix: missing Content-Security-Policy
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyFix}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#00000014] bg-white px-2.5 py-1 text-[13px] font-medium text-[#171717] transition-colors duration-150 hover:bg-[#EBEBEB]"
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

                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#912018]">
                      Before — header not present on response
                    </span>
                    <pre className="overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                      <code className="font-mono text-[12px] leading-relaxed text-[#171717]">{`Rule: SEC-MISSING-CSP (medium)
content-security-policy: (not present)`}</code>
                    </pre>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] text-[#4D4D4D]">
                      After — restrict script &amp; frame origins
                    </span>
                    <pre className="overflow-x-auto rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                      <code className="font-mono text-[12px] leading-relaxed text-[#171717]">
                        {CSP_AFTER_SNIPPET}
                      </code>
                    </pre>
                  </div>
                </div>

                <footer className="flex flex-col gap-0.5 border-t border-[#00000014] pt-2.5">
                  <span className="text-[13px] font-medium text-[#171717]">Why it matters</span>
                  <p className="text-[13px] leading-[1.45] text-[#4D4D4D]">
                    Adds defense-in-depth against XSS and prevents unauthorized iframe embedding.
                  </p>
                </footer>
              </article>
            </div>
          </div>
        </section>

        {/* Section 2: Checks */}
        <section
          id="checks"
          className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-10 sm:px-6 sm:py-12"
        >
          <div className="flex flex-col gap-6">
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 className="text-[30px] font-normal leading-[1.08] tracking-[-0.05em] text-[#171717] text-balance sm:text-[44px]">
                Five real audit layers. Zero fabricated findings.
              </h2>
              <p className="text-[15px] leading-[1.5] text-[#4D4D4D] text-pretty">
                Every finding links to collected HTTP responses, DOM checks, or browser network
                events. If a check cannot run in an environment, it is marked not assessed.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
              <article className="flex h-full flex-col justify-between gap-5 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)] lg:col-span-7">
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[6px] bg-[#EBEBEB] px-2 py-0.5 text-[12px] text-[#4D4D4D]">
                      Live Crawl + Optional Chromium
                    </span>
                    <Monitor className="h-4 w-4 text-[#4D4D4D]" aria-hidden="true" />
                  </div>
                  <h3 className="text-[15px] font-medium text-[#171717]">
                    How each scan runs
                  </h3>
                  <p className="max-w-prose text-[14px] leading-[1.5] text-[#4D4D4D]">
                    Target URLs are DNS-checked to block private/metadata IPs, crawled respecting{" "}
                    <code className="font-mono text-[12px] text-[#171717]">robots.txt</code>, and
                    optionally inspected in headless Chromium when available.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 1</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      SSRF-Guarded Crawl
                    </span>
                    <p className="text-[12px] leading-[1.35] text-[#4D4D4D]">
                      Validates DNS, redirects, status codes &amp; internal links.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 2</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      Browser Inspection
                    </span>
                    <p className="text-[12px] leading-[1.35] text-[#4D4D4D]">
                      Console errors, network log, Paint timings &amp; 390px overflow.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-3">
                    <span className="text-[12px] text-[#4D4D4D]">Stage 3</span>
                    <span className="text-[14px] font-medium text-[#171717]">
                      Evidence &amp; ZIP
                    </span>
                    <p className="text-[12px] leading-[1.35] text-[#4D4D4D]">
                      Verified findings exported as JSON, CSV &amp; Markdown.
                    </p>
                  </div>
                </div>
              </article>

              <article className="flex h-full flex-col justify-between divide-y divide-[#00000014] rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)] lg:col-span-5">
                <div className="flex flex-col gap-1 pb-3">
                  <span className="text-[12px] text-[#4D4D4D]">Frontend &amp; Performance</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Live DOM, accessibility &amp; timings
                  </h3>
                  <p className="text-[13px] text-[#4D4D4D]">
                    4xx/5xx pages, unlabeled inputs, duplicate IDs, mobile overflow, console errors
                    &amp; measured TTFB/FCP/CLS.
                  </p>
                </div>

                <div className="flex flex-col gap-1 py-3">
                  <span className="text-[12px] text-[#4D4D4D]">Backend &amp; Database</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    API requests, route matching &amp; SQL schema drift
                  </h3>
                  <p className="text-[13px] text-[#4D4D4D]">
                    Live XHR/fetch failures &amp; CORS + GitHub route contract and SQL migration
                    column checks.
                  </p>
                </div>

                <div className="flex flex-col gap-1 py-3">
                  <span className="text-[12px] text-[#4D4D4D]">Security</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Headers, mixed content &amp; leaked secrets
                  </h3>
                  <p className="text-[13px] text-[#4D4D4D]">
                    HTTPS, CSP, HSTS, nosniff, Referrer-Policy + redacted repo secrets &amp;{" "}
                    <code className="font-mono text-[11px]">NEXT_PUBLIC_*</code> exposures.
                  </p>
                </div>

                <div className="flex flex-col gap-1 pt-3">
                  <span className="text-[12px] text-[#4D4D4D]">SEO</span>
                  <h3 className="text-[14px] font-medium text-[#171717]">
                    Titles, canonicals, Open Graph &amp; robots.txt
                  </h3>
                  <p className="text-[13px] text-[#4D4D4D]">
                    Verifies canonical tags, H1 headings, viewport meta, social previews &amp;
                    robots.txt.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 3: Example Evidence-Backed Finding */}
        <section
          id="example-finding"
          className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-10 sm:px-6 sm:py-12"
        >
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-3 lg:col-span-5">
              <h2 className="text-[30px] font-normal leading-[1.08] tracking-[-0.05em] text-[#171717] text-balance sm:text-[44px]">
                Plain-language findings linked to real evidence.
              </h2>
              <p className="text-[15px] leading-[1.5] text-[#4D4D4D] text-pretty">
                Every issue lists its exact URL, rule ID, verification status, impact, remediation
                step, and supporting evidence IDs.
              </p>
            </div>

            <div className="lg:col-span-7">
              <article className="flex flex-col gap-3 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)]">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00000014] pb-2.5">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[15px] font-medium text-[#171717]">
                      Example finding: Missing meta description
                    </h3>
                    <span className="font-mono text-[12px] text-[#4D4D4D]">
                      FE-MISSING-META-DESC · Ev: ev-fe-1
                    </span>
                  </div>
                  <span className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] px-2 py-0.5 text-[12px] font-medium text-[#4D4D4D]">
                    Low · Frontend
                  </span>
                </header>

                <p className="text-[14px] text-[#4D4D4D]">
                  No <code className="font-mono text-[12px] text-[#171717]">&lt;meta name=&quot;description&quot;&gt;</code>{" "}
                  tag was found in the fetched HTML response. Search engines may generate less
                  helpful previews for this page.
                </p>

                <pre className="overflow-x-auto rounded-[6px] bg-[#FAFAFA] p-3">
                  <code className="font-mono text-[12px] leading-relaxed text-[#171717]">{`<meta name="description" content="Concise summary of this page." />`}</code>
                </pre>
              </article>
            </div>
          </div>
        </section>

        {/* Section 4: Test Your Build Action Section */}
        <section
          id="test-build"
          className="mx-auto max-w-6xl border-t border-[#00000014] px-5 py-10 sm:px-6 sm:py-12"
        >
          <article className="flex flex-col gap-5 rounded-[6px] bg-white p-5 text-[#171717] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_0_rgba(0,0,0,0.04)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex max-w-2xl flex-col gap-1.5">
                <h2 className="text-[28px] font-normal leading-[1.08] tracking-[-0.05em] text-[#171717] text-balance sm:text-[42px]">
                  Ready to scan your website?
                </h2>
                <p className="text-[15px] leading-[1.5] text-[#4D4D4D] text-pretty">
                  Submit any public HTTP/HTTPS URL and optional GitHub repository to run a live
                  5-layer audit.
                </p>
              </div>
              <span className="shrink-0 rounded-[6px] bg-[#EBEBEB] px-2.5 py-1 text-[12px] text-[#4D4D4D]">
                Passive · Read-only
              </span>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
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
                        placeholder="https://example.com"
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
                      GitHub Reference <span className="font-normal text-[#4D4D4D]">(optional metadata)</span>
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
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-[6px] bg-[#171717] px-4 py-2 text-[15px] font-normal text-white transition-colors duration-150 hover:bg-[#4D4D4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAFA] disabled:opacity-60"
                  >
                    <span>{submitting ? "Starting scan..." : "Start live scan"}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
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
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="flex flex-col gap-2 md:col-span-5">
              <Link href="/" className="inline-flex w-fit items-center gap-2 text-[#171717]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#171717] text-white">
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[15px] font-medium">Vibelytics</span>
              </Link>
              <p className="max-w-xs text-[13px] text-[#4D4D4D]">
                Passive website scanner for Frontend, Performance, Security headers &amp; API/Network
                observations.
              </p>
            </div>

            <div className="flex flex-col gap-2 md:col-span-2">
              <span className="text-[13px] font-medium text-[#171717]">Product</span>
              <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
                <li><a href="#checks" className="hover:text-[#171717]">Checks</a></li>
                <li><a href="#example-finding" className="hover:text-[#171717]">Example finding</a></li>
                <li><a href="#test-build" className="hover:text-[#171717]">Live scan</a></li>
              </ul>
            </div>

            <div className="flex flex-col gap-2 md:col-span-3">
              <span className="text-[13px] font-medium text-[#171717]">Audit layers</span>
              <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
                <li><a href="#checks" className="hover:text-[#171717]">Frontend &amp; Performance</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Backend &amp; APIs</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Database &amp; Schema</a></li>
                <li><a href="#checks" className="hover:text-[#171717]">Security &amp; SEO</a></li>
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
                <li><a href="#test-build" className="hover:text-[#171717]">Run a scan</a></li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#00000014] pt-4 text-[12px] text-[#71717B]">
            <span>© 2026 Vibelytics. Passive observation does not guarantee security.</span>
            <span>Same-origin bounded crawl · No credentials stored</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

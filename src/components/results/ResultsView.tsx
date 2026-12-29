"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FilterX,
  Globe,
  Info,
  Network,
  Search,
  ShieldAlert,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { getSeverityStyles } from "@/lib/utils";
import type {
  AnalysisCategory,
  ScanSeverity,
  WebsiteFinding,
  WebsiteScanRecord,
} from "@/lib/types/website-scan";

type ReportTab = "findings" | "pages" | "browser" | "performance" | "security" | "network" | "evidence";

export function WebsiteReportView({ scan }: { scan: WebsiteScanRecord }) {
  const [activeTab, setActiveTab] = React.useState<ReportTab>("findings");
  const [engineFilter, setEngineFilter] = React.useState<"all" | AnalysisCategory>("all");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | Exclude<ScanSeverity, "info">>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedFinding, setSelectedFinding] = React.useState<WebsiteFinding | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);
  const closeDrawerRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!selectedFinding) return;
    closeDrawerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedFinding(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedFinding]);

  const severityCounts = React.useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const f of scan.findings) {
      if (f.severity !== "info") counts[f.severity]++;
    }
    return counts;
  }, [scan.findings]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFindings = React.useMemo(() => {
    return scan.findings.filter((f) => {
      if (engineFilter !== "all" && f.engine !== engineFilter) return false;
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (!normalizedQuery) return true;
      const evidenceText = scan.evidence
        .filter((e) => f.evidenceIds.includes(e.id))
        .map((e) => `${e.id} ${e.summary} ${e.rawValue ?? ""}`)
        .join(" ")
        .toLowerCase();
      return (
        f.title.toLowerCase().includes(normalizedQuery) ||
        f.summary.toLowerCase().includes(normalizedQuery) ||
        f.ruleId.toLowerCase().includes(normalizedQuery) ||
        f.pageUrl.toLowerCase().includes(normalizedQuery) ||
        f.recommendation.toLowerCase().includes(normalizedQuery) ||
        evidenceText.includes(normalizedQuery)
      );
    });
  }, [scan.findings, scan.evidence, engineFilter, severityFilter, normalizedQuery]);

  const filteredPages = React.useMemo(() => {
    if (!normalizedQuery) return scan.pages;
    return scan.pages.filter(
      (p) =>
        p.finalUrl.toLowerCase().includes(normalizedQuery) ||
        p.title.toLowerCase().includes(normalizedQuery) ||
        String(p.statusCode).includes(normalizedQuery),
    );
  }, [scan.pages, normalizedQuery]);

  const filteredEvidence = React.useMemo(() => {
    if (!normalizedQuery) return scan.evidence;
    return scan.evidence.filter(
      (ev) =>
        ev.id.toLowerCase().includes(normalizedQuery) ||
        ev.type.toLowerCase().includes(normalizedQuery) ||
        ev.pageUrl.toLowerCase().includes(normalizedQuery) ||
        ev.summary.toLowerCase().includes(normalizedQuery),
    );
  }, [scan.evidence, normalizedQuery]);

  const hasFilters = engineFilter !== "all" || severityFilter !== "all" || normalizedQuery.length > 0;

  async function handleDownloadZip() {
    setDownloadError(null);
    setDownloading(true);
    try {
      const res = await fetch(`/api/scans/${encodeURIComponent(scan.id)}/download`);
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? `Download failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? `vibelytics-${scan.hostname}-${scan.id.slice(0, 8)}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Failed to download ZIP report.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopyFix(finding: WebsiteFinding) {
    try {
      const text = `[${finding.severity.toUpperCase()}] ${finding.title}\nRule: ${finding.ruleId}\nPage: ${finding.pageUrl}\nIssue: ${finding.summary}\nImpact: ${finding.impact}\nFix: ${finding.recommendation}`;
      await navigator.clipboard.writeText(text);
      setCopiedId(finding.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === finding.id ? null : prev)), 1800);
    } catch {
      setCopiedId(null);
    }
  }

  const tabs: TabOption<ReportTab>[] = [
    { id: "findings", label: "Findings", count: filteredFindings.length },
    { id: "pages", label: "Crawl & Pages", count: filteredPages.length },
    {
      id: "browser",
      label: "Browser",
      count: (scan.browser?.consoleErrors.length ?? 0) + (scan.browser?.pageErrors.length ?? 0),
    },
    { id: "performance", label: "Performance", count: scan.browser?.performance.length ?? 0 },
    { id: "security", label: "Security" },
    { id: "network", label: "Network", count: scan.browser?.networkEntries.length ?? 0 },
    { id: "evidence", label: "Evidence", count: filteredEvidence.length },
  ];

  const primaryPage = scan.pages.find((p) => p.depth === 0) ?? scan.pages[0];
  const headerKeys = [
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "referrer-policy",
    "x-frame-options",
    "server",
  ];

  const selectedEvidence = selectedFinding
    ? scan.evidence.filter((e) => selectedFinding.evidenceIds.includes(e.id))
    : [];

  return (
    <AppShell
      title={`Report: ${scan.hostname}`}
      subtitle={`Scan ID ${scan.id.slice(0, 8)} · ${scan.finalUrl}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadZip}
            disabled={downloading}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {downloading ? "Building ZIP..." : "Download ZIP"}
          </Button>
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              All Scans
            </Button>
          </Link>
          <Link href="/">
            <Button size="sm" className="vibe-btn-primary">
              New Live Scan
            </Button>
          </Link>
        </div>
      }
    >
      <div className="mx-auto max-w-7xl space-y-5">
        {downloadError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] text-red-800"
          >
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              aria-label="Dismiss error"
              className="vibe-focus rounded p-1 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Top Summary Banner */}
        <Card className="vercel-card">
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={scan.status === "failed" ? "destructive" : "default"} className="uppercase">
                  {scan.status}
                </Badge>
                <span className="inline-flex min-w-0 items-center gap-1 break-all text-[12px] text-[#4D4D4D]">
                  <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {scan.finalUrl}
                </span>
                {scan.durationMs && (
                  <span className="text-[12px] text-[#8F8F8F]">
                    · {(scan.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              <p className="text-[13px] text-[#4D4D4D]">
                Discovered <strong>{scan.pagesDiscovered}</strong> page(s) · Crawled{" "}
                <strong>{scan.pagesCrawled}</strong> · Browser inspected{" "}
                <strong>{scan.pagesInspectedInBrowser}</strong>
                {scan.browser?.browserVersion ? ` (Chromium ${scan.browser.browserVersion})` : ""}
                {scan.repoCommitSha
                  ? ` · GitHub ${scan.repoRef ?? ""} @ ${scan.repoCommitSha.slice(0, 7)} (${scan.repoFilesScanned ?? 0} files)`
                  : ""}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-4">
              <div className="rounded-[6px] bg-[#FAFAFA] px-4 py-2 text-center ring-1 ring-[#EBEBEB]">
                <div className="text-[11px] uppercase tracking-wide text-[#4D4D4D]">Health Score</div>
                <div className="font-mono text-[28px] font-semibold tabular-nums text-[#171717]">
                  {scan.healthScore !== null ? scan.healthScore : "N/A"}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                <span className="font-medium text-red-700">Critical: {severityCounts.critical}</span>
                <span className="font-medium text-orange-700">High: {severityCounts.high}</span>
                <span className="font-medium text-amber-700">Medium: {severityCounts.medium}</span>
                <span className="text-[#4D4D4D]">Low: {severityCounts.low}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Engine Status Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {scan.engines.map((eng) => (
            <Card key={eng.id} className="vercel-card">
              <CardContent className="space-y-1.5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#171717]">{eng.name}</span>
                  <Badge variant="secondary" className="text-[10px] uppercase">
                    {eng.status}
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[24px] font-medium tabular-nums text-[#171717]">
                    {eng.score !== null ? `${eng.score}` : "—"}
                  </span>
                  <span className="text-[12px] text-[#4D4D4D]">
                    {eng.issuesCount} finding(s)
                  </span>
                </div>
                <p className="text-[11px] text-[#8F8F8F]">{eng.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* AI / Deterministic Summary */}
        {scan.aiExplanation && (
          <Card className="vercel-card">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-[16px]">Analysis Summary</CardTitle>
                <Badge variant="secondary" className="text-[11px]">
                  {scan.aiExplanation.source === "llm_api"
                    ? `Model: ${scan.aiExplanation.configuredModel}`
                    : scan.aiExplanation.configuredModel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-[14px] text-[#171717]">
              <p>{scan.aiExplanation.executiveSummary}</p>
              {scan.aiExplanation.crossPageCorrelations.length > 0 && (
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="mb-1 text-[12px] font-medium text-[#171717]">
                    Cross-Page Correlations
                  </div>
                  <ul className="list-disc space-y-0.5 pl-5 text-[13px] text-[#4D4D4D]">
                    {scan.aiExplanation.crossPageCorrelations.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex items-start gap-2 rounded-[6px] bg-blue-50/70 px-3 py-2 text-[12px] text-blue-900">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Passive observation only. Zero detected findings does NOT mean a website is guaranteed secure or bug-free.
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Search & Tabs Bar */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="overflow-x-auto pb-1">
            <Tabs options={tabs} value={activeTab} onChange={setActiveTab} />
          </div>
          <div className="relative w-full md:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F8F8F]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search findings, rules, URLs..."
              aria-label="Search report findings, pages, and evidence"
              className="pl-9 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="vibe-focus absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#8F8F8F] hover:text-[#171717]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Findings Tab */}
        {activeTab === "findings" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "frontend", "backend", "database", "security", "seo"] as const).map((cat) => (
                  <Button
                    key={cat}
                    size="sm"
                    variant={engineFilter === cat ? "default" : "secondary"}
                    onClick={() => setEngineFilter(cat)}
                  >
                    {cat === "all" ? "All Engines" : cat === "seo" ? "SEO" : cat}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "critical", "high", "medium", "low"] as const).map((sev) => (
                  <Button
                    key={sev}
                    size="sm"
                    variant={severityFilter === sev ? "default" : "outline"}
                    onClick={() => setSeverityFilter(sev)}
                  >
                    {sev === "all" ? "All Severities" : sev}
                  </Button>
                ))}
                {hasFilters && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEngineFilter("all");
                      setSeverityFilter("all");
                      setSearchQuery("");
                    }}
                  >
                    <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                )}
              </div>
            </div>

            {filteredFindings.length === 0 ? (
              <Card className="vercel-card">
                <CardContent className="space-y-2 p-8 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
                  <p className="text-[15px] font-medium text-[#171717]">
                    No issues match the current filter on {scan.hostname}
                  </p>
                  <p className="text-[13px] text-[#4D4D4D]">
                    This reflects only the actual passive checks executed. No fabricated findings were added.
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredFindings.map((f: WebsiteFinding) => {
                const sev = getSeverityStyles(f.severity);
                return (
                  <Card
                    key={f.id}
                    className="vercel-card cursor-pointer transition-colors hover:bg-[#FAFAFA]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedFinding(f)}
                      className="vibe-focus w-full rounded-[6px] p-4 text-left"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[12px] font-medium ${sev.badgeClass}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${sev.dotClass}`} />
                              {sev.label}
                            </span>
                            <Badge variant="secondary" className="text-[11px] uppercase">
                              {f.engine}
                            </Badge>
                            <span className="font-mono text-[11px] text-[#4D4D4D]">{f.ruleId}</span>
                            <Badge variant="default" className="text-[11px] capitalize">
                              {f.status}
                            </Badge>
                          </div>
                          <span className="text-[12px] font-medium text-[#0068D6]">
                            View details →
                          </span>
                        </div>
                        <h3 className="text-[15px] font-medium text-[#171717]">{f.title}</h3>
                        <p className="text-[13px] text-[#4D4D4D]">{f.summary}</p>
                        <div className="break-all font-mono text-[12px] text-[#4D4D4D]">
                          {f.pageUrl} · {f.evidenceIds.length} evidence item(s)
                        </div>
                      </div>
                    </button>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {/* Crawl & Pages Tab */}
        {activeTab === "pages" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="text-[16px]">Discovered &amp; Crawled Pages</CardTitle>
              <CardDescription>
                robots.txt: {scan.crawlMap?.robotsTxtFound ? "Found" : "Not found"}
                {scan.crawlMap?.robotsDisallowedPaths.length
                  ? ` (${scan.crawlMap.robotsDisallowedPaths.length} disallow rule(s))`
                  : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">URL</th>
                    <th scope="col" className="px-3 py-2 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2 font-medium">Title</th>
                    <th scope="col" className="px-3 py-2 font-medium">Time</th>
                    <th scope="col" className="px-3 py-2 font-medium">Size</th>
                    <th scope="col" className="py-2 pl-3 font-medium">Depth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#00000014]">
                  {filteredPages.map((p) => (
                    <tr key={p.url}>
                      <td className="max-w-[340px] truncate py-2 pr-3 font-mono text-[12px] text-[#171717]">
                        {p.finalUrl}
                      </td>
                      <td className="px-3 py-2 font-mono text-[12px]">
                        {p.statusCode > 0 ? p.statusCode : p.fetchError ? "ERR" : "BLOCKED"}
                      </td>
                      <td className="max-w-[240px] truncate px-3 py-2 text-[#4D4D4D]">
                        {p.title || p.fetchError || "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[12px] tabular-nums">
                        {p.responseTimeMs ? `${p.responseTimeMs} ms` : "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[12px] tabular-nums">
                        {p.sizeBytes ? `${Math.round(p.sizeBytes / 1024)} KB` : "—"}
                      </td>
                      <td className="py-2 pl-3 font-mono text-[12px]">{p.depth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {/* Browser Diagnostics Tab */}
        {activeTab === "browser" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <Terminal className="h-4 w-4" aria-hidden="true" />
                Playwright Browser Diagnostics
              </CardTitle>
              <CardDescription>
                {scan.browser?.available
                  ? `Chromium ${scan.browser.browserVersion} inspected ${scan.browser.pagesInspected} rendered page(s).`
                  : scan.browser?.error ?? "Browser inspection did not run."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-[13px]">
              {scan.browser?.consoleErrors.length === 0 && scan.browser?.pageErrors.length === 0 ? (
                <p className="text-[#4D4D4D]">No console errors or uncaught JS exceptions observed.</p>
              ) : (
                <div className="space-y-2">
                  {scan.browser?.pageErrors.map((e, i) => (
                    <div key={`pe-${i}`} className="rounded-[6px] border border-red-200 bg-red-50 p-3">
                      <div className="font-mono text-[11px] text-red-700">UNCAUGHT EXCEPTION · {e.pageUrl}</div>
                      <div className="mt-1 break-words font-mono text-[12px] text-red-900">{e.message}</div>
                    </div>
                  ))}
                  {scan.browser?.consoleErrors.map((e, i) => (
                    <div key={`ce-${i}`} className="rounded-[6px] border border-amber-200 bg-amber-50 p-3">
                      <div className="font-mono text-[11px] text-amber-800">CONSOLE ERROR · {e.pageUrl}</div>
                      <div className="mt-1 break-words font-mono text-[12px] text-amber-950">{e.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Performance Tab */}
        {activeTab === "performance" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <Zap className="h-4 w-4" aria-hidden="true" />
                Measured Browser Performance Timings
              </CardTitle>
              <CardDescription>
                Actual Navigation Timing &amp; Paint API values collected in headless Chromium (unmeasured values show “—”).
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {!scan.browser?.performance.length ? (
                <p className="text-[13px] text-[#4D4D4D]">No browser performance measurements recorded.</p>
              ) : (
                <table className="w-full min-w-[600px] text-left text-[13px]">
                  <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-medium">Page</th>
                      <th scope="col" className="px-3 py-2 font-medium">TTFB</th>
                      <th scope="col" className="px-3 py-2 font-medium">DCL</th>
                      <th scope="col" className="px-3 py-2 font-medium">Load</th>
                      <th scope="col" className="px-3 py-2 font-medium">FCP</th>
                      <th scope="col" className="px-3 py-2 font-medium">CLS</th>
                      <th scope="col" className="py-2 pl-3 font-medium">Transfer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#00000014] font-mono text-[12px] tabular-nums">
                    {scan.browser.performance.map((m) => (
                      <tr key={m.pageUrl}>
                        <td className="max-w-[300px] truncate py-2 pr-3">{m.pageUrl}</td>
                        <td className="px-3 py-2">{m.ttfbMs !== null ? `${m.ttfbMs} ms` : "—"}</td>
                        <td className="px-3 py-2">{m.domContentLoadedMs !== null ? `${m.domContentLoadedMs} ms` : "—"}</td>
                        <td className="px-3 py-2">{m.loadEventMs !== null ? `${m.loadEventMs} ms` : "—"}</td>
                        <td className="px-3 py-2">{m.fcpMs !== null ? `${m.fcpMs} ms` : "—"}</td>
                        <td className="px-3 py-2">{m.cls !== null ? m.cls : "—"}</td>
                        <td className="py-2 pl-3">
                          {m.transferSizeBytes !== null ? `${Math.round(m.transferSizeBytes / 1024)} KB` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Security Headers Tab */}
        {activeTab === "security" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Observed Security Headers ({primaryPage?.finalUrl ?? scan.finalUrl})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[13px]">
              {headerKeys.map((k) => {
                const val = primaryPage?.headers[k];
                return (
                  <div
                    key={k}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-[6px] bg-[#FAFAFA] px-3 py-2 ring-1 ring-[#EBEBEB]"
                  >
                    <span className="font-mono font-medium text-[#171717]">{k}</span>
                    <span className={`break-all font-mono text-[12px] ${val ? "text-emerald-700" : "text-amber-700"}`}>
                      {val ?? "(not present)"}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Network Tab */}
        {activeTab === "network" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <Network className="h-4 w-4" aria-hidden="true" />
                Observed Browser Network Requests
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {!scan.browser?.networkEntries.length ? (
                <p className="text-[13px] text-[#4D4D4D]">No browser network requests recorded.</p>
              ) : (
                <table className="w-full min-w-[640px] text-left text-[12px]">
                  <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                    <tr>
                      <th scope="col" className="py-2 pr-2 font-medium">Method</th>
                      <th scope="col" className="px-2 py-2 font-medium">Status</th>
                      <th scope="col" className="px-2 py-2 font-medium">Type</th>
                      <th scope="col" className="px-2 py-2 font-medium">Scope</th>
                      <th scope="col" className="py-2 pl-2 font-medium">Request URL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#00000014] font-mono">
                    {scan.browser.networkEntries.slice(0, 100).map((n, i) => (
                      <tr key={i} className={n.failed ? "bg-red-50/50" : ""}>
                        <td className="py-1.5 pr-2">{n.method}</td>
                        <td className="px-2 py-1.5">{n.status ?? n.failureText ?? "ERR"}</td>
                        <td className="px-2 py-1.5">{n.resourceType}</td>
                        <td className="px-2 py-1.5">{n.isThirdParty ? "3rd-party" : "Same-origin"}</td>
                        <td className="max-w-[420px] truncate py-1.5 pl-2">{n.requestUrl}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Evidence Inspector Tab */}
        {activeTab === "evidence" && (
          <Card className="vercel-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <FileCode2 className="h-4 w-4" aria-hidden="true" />
                Evidence Inspector ({filteredEvidence.length} items)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {filteredEvidence.length === 0 ? (
                <p className="text-[13px] text-[#4D4D4D]">No evidence items match the current search.</p>
              ) : (
                filteredEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="space-y-1 rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="font-mono font-semibold text-[#171717]">{ev.id}</span>
                      <Badge variant="secondary" className="text-[10px] uppercase">{ev.type}</Badge>
                      <span className="break-all font-mono text-[#4D4D4D]">{ev.pageUrl}</span>
                    </div>
                    <p className="text-[13px] text-[#171717]">{ev.summary}</p>
                    {ev.rawValue && (
                      <code className="block break-all text-[11px] text-[#4D4D4D]">{ev.rawValue}</code>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* Not Assessed & Limitations */}
        <Card className="vercel-card">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <AlertCircle className="h-4 w-4 text-[#4D4D4D]" aria-hidden="true" />
              Checks Not Performed &amp; Limitations
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-[13px] text-[#4D4D4D] md:grid-cols-2">
            <div>
              <div className="mb-1 font-medium text-[#171717]">Not Assessed</div>
              <ul className="list-disc space-y-0.5 pl-5">
                {scan.notAssessedChecks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-1 font-medium text-[#171717]">Limitations</div>
              <ul className="list-disc space-y-0.5 pl-5">
                {scan.limitations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Finding Detail Slide-Over Drawer */}
      {selectedFinding && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="real-finding-detail-title"
        >
          <div
            className="fixed inset-0 bg-[#171717]/30"
            onClick={() => setSelectedFinding(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#00000014] bg-[#FFFFFF] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#00000014] p-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[12px] font-medium ${getSeverityStyles(selectedFinding.severity).badgeClass}`}
                  >
                    {getSeverityStyles(selectedFinding.severity).label}
                  </span>
                  <Badge variant="secondary" className="text-[11px] uppercase">
                    {selectedFinding.engine}
                  </Badge>
                  <span className="font-mono text-[11px] text-[#4D4D4D]">
                    {selectedFinding.ruleId}
                  </span>
                </div>
                <h2
                  id="real-finding-detail-title"
                  className="text-[18px] font-medium tracking-[-0.02em] text-[#171717]"
                >
                  {selectedFinding.title}
                </h2>
              </div>
              <button
                ref={closeDrawerRef}
                type="button"
                aria-label="Close finding details"
                onClick={() => setSelectedFinding(null)}
                className="vibe-focus inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[6px] bg-[#FFFFFF] text-[#4D4D4D] shadow-[0_0_0_1px_rgb(235,235,235)] hover:bg-[#F2F2F2] hover:text-[#171717]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-[13px]">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="text-[11px] text-[#4D4D4D]">Verification</div>
                  <div className="mt-0.5 font-medium capitalize text-[#171717]">
                    {selectedFinding.status}
                  </div>
                </div>
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="text-[11px] text-[#4D4D4D]">Confidence</div>
                  <div className="mt-0.5 font-medium capitalize text-[#171717]">
                    {selectedFinding.confidence}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="font-medium text-[#171717]">Affected Page</h3>
                <code className="block break-all rounded-[6px] bg-[#FAFAFA] p-2.5 text-[12px] text-[#171717] ring-1 ring-[#EBEBEB]">
                  {selectedFinding.pageUrl}
                </code>
              </div>

              <div className="space-y-1">
                <h3 className="font-medium text-[#171717]">Summary</h3>
                <p className="text-[#4D4D4D]">{selectedFinding.summary}</p>
              </div>

              <div className="space-y-1">
                <h3 className="font-medium text-[#171717]">Impact</h3>
                <p className="text-[#4D4D4D]">{selectedFinding.impact}</p>
              </div>

              <div className="space-y-1.5 rounded-[6px] bg-emerald-50/70 p-3.5 ring-1 ring-emerald-200">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-emerald-950">Recommended Fix</h3>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleCopyFix(selectedFinding)}
                  >
                    {copiedId === selectedFinding.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-emerald-900">{selectedFinding.recommendation}</p>
              </div>

              <div className="space-y-2">
                <h3 className="font-medium text-[#171717]">
                  Supporting Evidence ({selectedEvidence.length})
                </h3>
                {selectedEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="space-y-1 rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-[#171717]">{ev.id}</span>
                      <Badge variant="secondary" className="text-[10px] uppercase">
                        {ev.type}
                      </Badge>
                    </div>
                    <p className="text-[12px] text-[#171717]">{ev.summary}</p>
                    {ev.rawValue && (
                      <code className="block break-all text-[11px] text-[#4D4D4D]">
                        {ev.rawValue}
                      </code>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Globe,
  Info,
  ShieldAlert,
  Terminal,
  Zap,
  Network,
  FileCode2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { getSeverityStyles } from "@/lib/utils";
import type { AnalysisCategory, WebsiteFinding, WebsiteScanRecord } from "@/lib/types/website-scan";

type ReportTab = "findings" | "pages" | "browser" | "performance" | "security" | "network" | "evidence";

export function WebsiteReportView({ scan }: { scan: WebsiteScanRecord }) {
  const [activeTab, setActiveTab] = React.useState<ReportTab>("findings");
  const [engineFilter, setEngineFilter] = React.useState<"all" | AnalysisCategory>("all");

  const severityCounts = React.useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const f of scan.findings) {
      if (f.severity !== "info") counts[f.severity]++;
    }
    return counts;
  }, [scan.findings]);

  const filteredFindings = React.useMemo(() => {
    if (engineFilter === "all") return scan.findings;
    return scan.findings.filter((f) => f.engine === engineFilter);
  }, [scan.findings, engineFilter]);

  const tabs: TabOption<ReportTab>[] = [
    { id: "findings", label: "Findings", count: scan.findings.length },
    { id: "pages", label: "Crawl & Pages", count: scan.pages.length },
    {
      id: "browser",
      label: "Browser",
      count: (scan.browser?.consoleErrors.length ?? 0) + (scan.browser?.pageErrors.length ?? 0),
    },
    { id: "performance", label: "Performance", count: scan.browser?.performance.length ?? 0 },
    { id: "security", label: "Security" },
    { id: "network", label: "Network", count: scan.browser?.networkEntries.length ?? 0 },
    { id: "evidence", label: "Evidence", count: scan.evidence.length },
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

  return (
    <AppShell
      title={`Report: ${scan.hostname}`}
      subtitle={`Scan ID ${scan.id.slice(0, 8)} · ${scan.finalUrl}`}
      actions={
        <div className="flex items-center gap-2">
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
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
        {/* Top Summary Banner */}
        <Card className="vercel-card">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={scan.status === "failed" ? "destructive" : "default"} className="uppercase">
                  {scan.status}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[12px] text-[#4D4D4D]">
                  <Globe className="h-3.5 w-3.5" />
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
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="rounded-[6px] bg-[#FAFAFA] px-4 py-2 text-center ring-1 ring-[#EBEBEB]">
                <div className="text-[11px] uppercase tracking-wide text-[#4D4D4D]">Health Score</div>
                <div className="font-mono text-[28px] font-semibold tabular-nums text-[#171717]">
                  {scan.healthScore !== null ? scan.healthScore : "N/A"}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                <span className="text-red-700 font-medium">Critical: {severityCounts.critical}</span>
                <span className="text-orange-700 font-medium">High: {severityCounts.high}</span>
                <span className="text-amber-700 font-medium">Medium: {severityCounts.medium}</span>
                <span className="text-[#4D4D4D]">Low: {severityCounts.low}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Engine Status Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scan.engines.map((eng) => (
            <Card key={eng.id} className="vercel-card">
              <CardContent className="p-4 space-y-1.5">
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
                  <div className="text-[12px] font-medium text-[#171717] mb-1">
                    Cross-Page Correlations
                  </div>
                  <ul className="list-disc pl-5 text-[13px] text-[#4D4D4D] space-y-0.5">
                    {scan.aiExplanation.crossPageCorrelations.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex items-start gap-2 rounded-[6px] bg-blue-50/70 px-3 py-2 text-[12px] text-blue-900">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Passive observation only. Zero detected findings does NOT mean a website is guaranteed secure or bug-free.
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation Tabs */}
        <Tabs options={tabs} value={activeTab} onChange={setActiveTab} />

        {/* Findings Tab */}
        {activeTab === "findings" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "frontend", "performance", "security", "api_network"] as const).map((cat) => (
                <Button
                  key={cat}
                  size="sm"
                  variant={engineFilter === cat ? "default" : "secondary"}
                  onClick={() => setEngineFilter(cat)}
                >
                  {cat === "all" ? "All" : cat === "api_network" ? "API & Network" : cat}
                </Button>
              ))}
            </div>

            {filteredFindings.length === 0 ? (
              <Card className="vercel-card">
                <CardContent className="p-8 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                  <p className="text-[15px] font-medium text-[#171717]">
                    No issues detected by this filter on {scan.hostname}
                  </p>
                  <p className="text-[13px] text-[#4D4D4D]">
                    This reflects only the actual passive checks executed. No fabricated findings were added.
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredFindings.map((f: WebsiteFinding) => {
                const sev = getSeverityStyles(f.severity);
                const linkedEv = scan.evidence.filter((e) => f.evidenceIds.includes(e.id));
                return (
                  <Card key={f.id} className="vercel-card">
                    <CardContent className="p-4 space-y-2.5">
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
                      <h3 className="text-[15px] font-medium text-[#171717]">{f.title}</h3>
                      <p className="text-[13px] text-[#4D4D4D]">{f.summary}</p>
                      <div className="text-[12px] text-[#4D4D4D]">
                        <strong>Page:</strong>{" "}
                        <span className="font-mono text-[#171717]">{f.pageUrl}</span>
                      </div>
                      <div className="text-[12px] text-[#4D4D4D]">
                        <strong>Impact:</strong> {f.impact}
                      </div>
                      <div className="rounded-[6px] bg-emerald-50/60 px-3 py-2 text-[12px] text-emerald-950 ring-1 ring-emerald-200/70">
                        <strong>Recommended fix:</strong> {f.recommendation}
                      </div>
                      {linkedEv.length > 0 && (
                        <div className="text-[11px] text-[#8F8F8F]">
                          Evidence IDs:{" "}
                          <span className="font-mono text-[#4D4D4D]">
                            {linkedEv.map((e) => `${e.id} (${e.summary})`).join(" · ")}
                          </span>
                        </div>
                      )}
                    </CardContent>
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
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">URL</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 font-medium">Title</th>
                    <th className="py-2 px-3 font-medium">Time</th>
                    <th className="py-2 px-3 font-medium">Size</th>
                    <th className="py-2 pl-3 font-medium">Depth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#00000014]">
                  {scan.pages.map((p) => (
                    <tr key={p.url}>
                      <td className="py-2 pr-3 font-mono text-[12px] text-[#171717] max-w-[340px] truncate">
                        {p.finalUrl}
                      </td>
                      <td className="py-2 px-3 font-mono text-[12px]">
                        {p.statusCode > 0 ? p.statusCode : p.fetchError ? "ERR" : "BLOCKED"}
                      </td>
                      <td className="py-2 px-3 text-[#4D4D4D] max-w-[240px] truncate">
                        {p.title || p.fetchError || "—"}
                      </td>
                      <td className="py-2 px-3 font-mono text-[12px] tabular-nums">
                        {p.responseTimeMs ? `${p.responseTimeMs} ms` : "—"}
                      </td>
                      <td className="py-2 px-3 font-mono text-[12px] tabular-nums">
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
                <Terminal className="h-4 w-4" />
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
                      <div className="mt-1 font-mono text-[12px] text-red-900">{e.message}</div>
                    </div>
                  ))}
                  {scan.browser?.consoleErrors.map((e, i) => (
                    <div key={`ce-${i}`} className="rounded-[6px] border border-amber-200 bg-amber-50 p-3">
                      <div className="font-mono text-[11px] text-amber-800">CONSOLE ERROR · {e.pageUrl}</div>
                      <div className="mt-1 font-mono text-[12px] text-amber-950">{e.text}</div>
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
                <Zap className="h-4 w-4" />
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
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Page</th>
                      <th className="py-2 px-3 font-medium">TTFB</th>
                      <th className="py-2 px-3 font-medium">DCL</th>
                      <th className="py-2 px-3 font-medium">Load</th>
                      <th className="py-2 px-3 font-medium">FCP</th>
                      <th className="py-2 px-3 font-medium">CLS</th>
                      <th className="py-2 pl-3 font-medium">Transfer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#00000014] font-mono text-[12px] tabular-nums">
                    {scan.browser.performance.map((m) => (
                      <tr key={m.pageUrl}>
                        <td className="py-2 pr-3 max-w-[300px] truncate">{m.pageUrl}</td>
                        <td className="py-2 px-3">{m.ttfbMs !== null ? `${m.ttfbMs} ms` : "—"}</td>
                        <td className="py-2 px-3">{m.domContentLoadedMs !== null ? `${m.domContentLoadedMs} ms` : "—"}</td>
                        <td className="py-2 px-3">{m.loadEventMs !== null ? `${m.loadEventMs} ms` : "—"}</td>
                        <td className="py-2 px-3">{m.fcpMs !== null ? `${m.fcpMs} ms` : "—"}</td>
                        <td className="py-2 px-3">{m.cls !== null ? m.cls : "—"}</td>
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
                <ShieldAlert className="h-4 w-4" />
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
                    <span className={`font-mono text-[12px] break-all ${val ? "text-emerald-700" : "text-amber-700"}`}>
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
                <Network className="h-4 w-4" />
                Observed Browser Network Requests
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {!scan.browser?.networkEntries.length ? (
                <p className="text-[13px] text-[#4D4D4D]">No browser network requests recorded.</p>
              ) : (
                <table className="w-full text-left text-[12px]">
                  <thead className="border-b border-[#00000014] text-[#4D4D4D]">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Method</th>
                      <th className="py-2 px-2 font-medium">Status</th>
                      <th className="py-2 px-2 font-medium">Type</th>
                      <th className="py-2 px-2 font-medium">Scope</th>
                      <th className="py-2 pl-2 font-medium">Request URL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#00000014] font-mono">
                    {scan.browser.networkEntries.slice(0, 100).map((n, i) => (
                      <tr key={i} className={n.failed ? "bg-red-50/50" : ""}>
                        <td className="py-1.5 pr-2">{n.method}</td>
                        <td className="py-1.5 px-2">{n.status ?? n.failureText ?? "ERR"}</td>
                        <td className="py-1.5 px-2">{n.resourceType}</td>
                        <td className="py-1.5 px-2">{n.isThirdParty ? "3rd-party" : "Same-origin"}</td>
                        <td className="py-1.5 pl-2 max-w-[420px] truncate">{n.requestUrl}</td>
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
                <FileCode2 className="h-4 w-4" />
                Evidence Inspector ({scan.evidence.length} items)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {scan.evidence.length === 0 ? (
                <p className="text-[13px] text-[#4D4D4D]">No evidence items collected.</p>
              ) : (
                scan.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB] space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="font-mono font-semibold text-[#171717]">{ev.id}</span>
                      <Badge variant="secondary" className="text-[10px] uppercase">{ev.type}</Badge>
                      <span className="font-mono text-[#4D4D4D]">{ev.pageUrl}</span>
                    </div>
                    <p className="text-[13px] text-[#171717]">{ev.summary}</p>
                    {ev.rawValue && (
                      <code className="block text-[11px] text-[#4D4D4D] break-all">{ev.rawValue}</code>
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
              <AlertCircle className="h-4 w-4 text-[#4D4D4D]" />
              Checks Not Performed &amp; Limitations
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 text-[13px] text-[#4D4D4D]">
            <div>
              <div className="font-medium text-[#171717] mb-1">Not Assessed</div>
              <ul className="list-disc pl-5 space-y-0.5">
                {scan.notAssessedChecks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-medium text-[#171717] mb-1">Limitations</div>
              <ul className="list-disc pl-5 space-y-0.5">
                {scan.limitations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

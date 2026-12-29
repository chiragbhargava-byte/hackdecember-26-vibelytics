"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getRealWebsiteScan } from "@/lib/api/client";
import type { WebsiteScanRecord, WebsiteScanStage } from "@/lib/types/website-scan";

const REAL_STAGES: Array<{ stage: WebsiteScanStage; label: string }> = [
  { stage: "validating_target", label: "Validating target URL & DNS" },
  { stage: "fetching_homepage", label: "Fetching homepage" },
  { stage: "discovering_pages", label: "Discovering internal pages" },
  { stage: "crawling_website", label: "Crawling website" },
  { stage: "launching_browser", label: "Launching headless Chromium" },
  { stage: "inspecting_pages", label: "Inspecting rendered pages" },
  { stage: "collecting_network", label: "Collecting network & perf evidence" },
  { stage: "running_engines", label: "Running analysis engines" },
  { stage: "generating_ai", label: "Generating evidence-grounded explanation" },
  { stage: "validating_findings", label: "Validating findings against evidence IDs" },
  { stage: "building_report", label: "Building final report" },
];

interface ScanProgressViewProps {
  scanId?: string;
  repoUrl?: string;
  websiteUrl?: string;
}

export function ScanProgressView({ scanId, websiteUrl }: ScanProgressViewProps) {
  const router = useRouter();
  const [scan, setScan] = React.useState<WebsiteScanRecord | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!scanId) {
      setError("No scan ID provided. Submit a public website URL from the landing page or dashboard.");
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    let consecutiveErrors = 0;
    const pollStartedAt = Date.now();

    async function poll() {
      if (cancelled || !scanId) return;
      if (Date.now() - pollStartedAt > 95_000) {
        setError("Scan timed out while waiting for completion. Please retry.");
        return;
      }
      try {
        const data = await getRealWebsiteScan(scanId);
        if (cancelled) return;
        consecutiveErrors = 0;
        setScan(data);
        setError(data.status === "failed" ? (data.error ?? "Scan failed.") : null);

        if (data.status === "completed" || data.status === "partial") {
          window.setTimeout(() => {
            if (!cancelled) {
              router.push(`/results?scanId=${encodeURIComponent(data.id)}`);
            }
          }, 700);
          return;
        }
        if (data.status === "failed") {
          return;
        }
        timer = window.setTimeout(poll, 450);
      } catch (err) {
        if (cancelled) return;
        consecutiveErrors += 1;
        if (consecutiveErrors < 3) {
          timer = window.setTimeout(poll, 800);
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to fetch scan status.");
      }
    }

    void poll();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [scanId, router]);

  const currentIdx = React.useMemo(() => {
    if (!scan) return -1;
    if (scan.status === "completed" || scan.status === "partial") return REAL_STAGES.length;
    return REAL_STAGES.findIndex((s) => s.stage === scan.stage);
  }, [scan]);

  const progress = scan?.progressPercent ?? 0;

  return (
    <AppShell
      title="Live Website Scan"
      subtitle={scan?.hostname ?? websiteUrl ?? "Real-time crawler & browser execution"}
      actions={
        <Link href="/">
          <Button variant="secondary" size="sm">
            <RotateCcw className="h-3.5 w-3.5" />
            New Scan
          </Button>
        </Link>
      }
    >
      <div className="mx-auto max-w-4xl space-y-5">
        <Card className="vercel-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-[20px]">
                  <Globe className="h-5 w-5 text-[#171717]" />
                  {scan?.finalUrl ?? websiteUrl ?? "Initializing scan..."}
                </CardTitle>
                <CardDescription>
                  {scan?.stageMessage ?? "Connecting to real scanning pipeline..."}
                </CardDescription>
              </div>
              {scan && (
                <Badge
                  variant={
                    scan.status === "failed"
                      ? "destructive"
                      : scan.status === "completed" || scan.status === "partial"
                        ? "default"
                        : "secondary"
                  }
                  className="uppercase"
                >
                  {scan.status}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px] text-[#4D4D4D]">
                <span>Actual pipeline progress</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>

            {scan && (
              <div className="grid grid-cols-3 gap-3 text-[13px]">
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="text-[#4D4D4D]">Pages Discovered</div>
                  <div className="mt-0.5 font-mono text-[18px] font-medium tabular-nums text-[#171717]">
                    {scan.pagesDiscovered}
                  </div>
                </div>
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="text-[#4D4D4D]">Pages Crawled</div>
                  <div className="mt-0.5 font-mono text-[18px] font-medium tabular-nums text-[#171717]">
                    {scan.pagesCrawled}
                  </div>
                </div>
                <div className="rounded-[6px] bg-[#FAFAFA] p-3 ring-1 ring-[#EBEBEB]">
                  <div className="text-[#4D4D4D]">Browser Inspected</div>
                  <div className="mt-0.5 font-mono text-[18px] font-medium tabular-nums text-[#171717]">
                    {scan.pagesInspectedInBrowser}
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-[6px] border border-red-200 bg-red-50 p-4 text-[14px] text-red-800"
              >
                <div className="flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Scan halted with real error
                </div>
                <p className="text-[13px]">{error}</p>
                <p className="text-[12px] text-red-700">
                  No demo or fabricated results are displayed for failed scans.
                </p>
                {scan && scan.pagesCrawled > 0 && (
                  <div className="pt-1">
                    <Link href={`/results?scanId=${encodeURIComponent(scan.id)}`}>
                      <Button variant="secondary" size="sm">
                        View partial collected data
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="divide-y divide-[#00000014] rounded-[6px] border border-[#00000014]">
              {REAL_STAGES.map((item, idx) => {
                const isDone =
                  scan?.status === "completed" ||
                  scan?.status === "partial" ||
                  (currentIdx !== -1 && idx < currentIdx);
                const isActive =
                  scan?.status === "running" && item.stage === scan.stage;
                const isFailed =
                  scan?.status === "failed" &&
                  scan.stageLog.some((l) => l.stage === item.stage && l.status === "failed");

                return (
                  <div
                    key={item.stage}
                    className="flex items-center justify-between px-4 py-2.5 text-[13px]"
                  >
                    <div className="flex items-center gap-2.5">
                      {isFailed ? (
                        <AlertCircle className="h-4 w-4 text-red-600" />
                      ) : isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : isActive ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#0068D6]" />
                      ) : (
                        <Clock className="h-4 w-4 text-[#8F8F8F]" />
                      )}
                      <span
                        className={
                          isDone || isActive
                            ? "font-medium text-[#171717]"
                            : "text-[#8F8F8F]"
                        }
                      >
                        {item.label}
                      </span>
                    </div>
                    <span className="text-[12px] text-[#4D4D4D]">
                      {isFailed ? "Failed" : isDone ? "Done" : isActive ? "Running" : "Pending"}
                    </span>
                  </div>
                );
              })}
            </div>

            {scan && (scan.status === "completed" || scan.status === "partial") && (
              <div className="flex justify-end pt-2">
                <Link href={`/results?scanId=${encodeURIComponent(scan.id)}`}>
                  <Button className="vibe-btn-primary">
                    View Full Report
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { WebsiteReportView } from "@/components/results/ResultsView";
import type { WebsiteScanRecord } from "@/lib/types/website-scan";

export function ResultsClientLoader({
  scanId,
  initialScan,
}: {
  scanId?: string;
  initialScan: WebsiteScanRecord | null;
}) {
  const [scan, setScan] = React.useState<WebsiteScanRecord | null>(initialScan);
  const [checkedClient, setCheckedClient] = React.useState(Boolean(initialScan));

  React.useEffect(() => {
    if (initialScan || !scanId) {
      setCheckedClient(true);
      return;
    }
    try {
      const cached = window.sessionStorage.getItem(`vibelytics_scan_${scanId}`);
      if (cached) {
        setScan(JSON.parse(cached) as WebsiteScanRecord);
      }
    } catch {
      // ignore
    } finally {
      setCheckedClient(true);
    }
  }, [scanId, initialScan]);

  if (!checkedClient) {
    return (
      <AppShell title="Scan Report" subtitle="Loading report...">
        <div className="mx-auto max-w-2xl">
          <Card className="vercel-card">
            <CardContent className="p-8 text-center text-[14px] text-[#4D4D4D]">
              Loading scan report...
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  if (!scan) {
    return (
      <AppShell title="Scan Report" subtitle="No report found">
        <div className="mx-auto max-w-2xl">
          <Card className="vercel-card">
            <CardContent className="space-y-3 p-8 text-center">
              <h2 className="text-[18px] font-medium text-[#171717]">
                {scanId ? `Scan "${scanId}" not found` : "No live scans have been run yet"}
              </h2>
              <p className="text-[14px] text-[#4D4D4D]">
                Vibelytics never displays fabricated or demo reports in place of a real website scan.
              </p>
              <Link href="/">
                <Button className="vibe-btn-primary">Scan a Live Website</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  return <WebsiteReportView scan={scan} />;
}

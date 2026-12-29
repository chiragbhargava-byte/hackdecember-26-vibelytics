"use client";

import * as React from "react";
import { Download, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createTextZip } from "@/lib/reporting/text-zip";
import type { WebsiteFinding, WebsiteScanRecord } from "@/lib/types/website-scan";

function findingText(f: WebsiteFinding) {
  return [
    `# ${f.title}`,
    `ID: ${f.id}`,
    `Category: ${f.engine}`,
    `Severity: ${f.severity}`,
    `Confidence: ${f.confidence}`,
    `Status: ${f.status}`,
    `Page: ${f.pageUrl}`,
    "", "## Summary", f.summary,
    "", "## Impact", f.impact,
    "", "## Recorded recommendation", f.recommendation,
    "", "## Evidence IDs", f.evidenceIds.join(", ") || "None",
  ].join("\n");
}

function uiPrompt(f: WebsiteFinding) {
  return [
    "Investigate and fix this reported interface issue in the project.",
    "Verify the behavior first, implement an appropriate fix, and add a regression test where practical.",
    "Explain the changes and how to verify them.",
    "", findingText(f),
  ].join("\n");
}

export function ReportDownload({ scan }: { scan: WebsiteScanRecord }) {
  function download() {
    const files = [
      { name: "README.md", content: `# Vibelytics report\n\nTarget: ${scan.finalUrl}\nScan: ${scan.id}\nStatus: ${scan.status}\nFindings: ${scan.findings.length}\n\nEach finding is in the findings folder.\n` },
      { name: "report.json", content: JSON.stringify({ id: scan.id, target: scan.finalUrl, status: scan.status, findings: scan.findings }, null, 2) },
      ...scan.findings.map((f, index) => ({
        name: `findings/${String(index + 1).padStart(3, "0")}.md`,
        content: findingText(f) + (f.engine === "frontend" ? `\n\n## Implementation prompt\n${uiPrompt(f)}\n` : ""),
      })),
    ];
    const url = URL.createObjectURL(createTextZip(files));
    const link = document.createElement("a");
    link.href = url;
    link.download = `vibelytics-report-${scan.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Button variant="outline" size="sm" onClick={download}><Download className="h-4 w-4" /> Download ZIP</Button>;
}

export function FindingDetails({ finding, onClose }: { finding: WebsiteFinding | null; onClose: () => void }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [message, setMessage] = React.useState("");
  React.useEffect(() => {
    const element = dialog.current;
    if (finding && element && !element.open) element.showModal();
    if (!finding && element?.open) element.close();
    setMessage("");
  }, [finding]);
  async function copyPrompt() {
    if (!finding) return;
    try {
      await navigator.clipboard.writeText(uiPrompt(finding));
      setMessage("Prompt copied");
    } catch {
      setMessage("Clipboard unavailable. Select and copy the prompt below.");
    }
  }
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l border-neutral-200 bg-white p-0 text-neutral-900 shadow-xl backdrop:bg-black/30">
      {finding && <div className="space-y-5 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-medium uppercase tracking-wide text-neutral-600">Finding details</p>
            <h2 className="mt-2 text-xl font-semibold">{finding.title}</h2></div>
          <Button variant="outline" size="icon" aria-label="Close finding details" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-neutral-100 p-4 text-sm">
          {Object.entries({ Severity: finding.severity, Confidence: finding.confidence, Category: finding.engine, Status: finding.status }).map(([key, value]) =>
            <div key={key}><dt className="text-neutral-600">{key}</dt><dd className="mt-1 font-medium capitalize">{value}</dd></div>)}
        </dl>
        {Object.entries({ Summary: finding.summary, Impact: finding.impact, Page: finding.pageUrl, "Recorded recommendation": finding.recommendation, "Evidence IDs": finding.evidenceIds.join(", ") || "None" }).map(([label, value]) =>
          <section key={label}><h3 className="text-sm font-semibold text-neutral-600">{label}</h3><p className="mt-1 break-words text-sm leading-6">{value}</p></section>)}
        {finding.engine === "frontend" && <section className="space-y-2">
          <div className="flex items-center justify-between"><h3 className="font-semibold">Implementation prompt</h3>
            <Button variant="outline" size="sm" onClick={copyPrompt}><Copy className="h-4 w-4" /> Copy</Button></div>
          <pre className="whitespace-pre-wrap break-words rounded-lg bg-neutral-100 p-3 text-xs leading-5">{uiPrompt(finding)}</pre>
          <p role="status" className="text-sm text-neutral-600">{message}</p>
        </section>}
      </div>}
    </dialog>
  );
}

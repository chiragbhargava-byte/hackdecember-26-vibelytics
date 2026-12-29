"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Globe, GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createRealWebsiteScan } from "@/lib/api/client";
import { DEMO_REPO_URL } from "@/lib/fixtures/demo-repo";
import { isSampleWebsiteUrl, SAMPLE_WEBSITE_URL } from "@/lib/fixtures/sample-website";
import { validateGitHubRepo, validateWebsiteUrl } from "@/lib/validation";

interface AuditInputFormProps {
  targetRoute?: "/scan" | "/dashboard";
  initialRepo?: string;
  initialUrl?: string;
  title?: string;
  submitLabel?: string;
  compact?: boolean;
}

export function AuditInputForm({
  targetRoute = "/scan",
  initialRepo = "",
  initialUrl = "",
  title = "Scan a live website",
  submitLabel = "Start live scan",
  compact = false,
}: AuditInputFormProps) {
  const router = useRouter();
  const [websiteInput, setWebsiteInput] = React.useState(initialUrl);
  const [repoInput, setRepoInput] = React.useState(initialRepo);
  const [websiteError, setWebsiteError] = React.useState<string | null>(null);
  const [repoError, setRepoError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatusMessage(null);

    const urlResult = validateWebsiteUrl(websiteInput);
    setWebsiteError(urlResult.valid ? null : (urlResult.error ?? "Invalid website URL"));

    let normalizedRepo: string | undefined;
    if (repoInput.trim()) {
      const repoResult = validateGitHubRepo(repoInput);
      setRepoError(repoResult.valid ? null : (repoResult.error ?? "Invalid GitHub URL"));
      if (!repoResult.valid) return;
      normalizedRepo = repoResult.normalized;
    } else {
      setRepoError(null);
    }

    if (!urlResult.valid || !urlResult.normalized) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await createRealWebsiteScan({
        websiteUrl: urlResult.normalized,
        repoUrl: normalizedRepo,
      });

      const params = new URLSearchParams({
        scanId: response.scanId,
        url: urlResult.normalized,
        ...(normalizedRepo ? { repo: normalizedRepo } : {}),
      });

      router.push(`${targetRoute}?${params.toString()}`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Unable to start live website scan.",
      );
      setSubmitting(false);
    }
  }

  function handleFillSample() {
    setWebsiteInput(SAMPLE_WEBSITE_URL);
    setRepoInput(DEMO_REPO_URL);
    setWebsiteError(null);
    setRepoError(null);
    setStatusMessage(null);
  }

  const usingSampleTarget = isSampleWebsiteUrl(websiteInput);

  return (
    <div id="audit-form" className={`vercel-card ${compact ? "p-4 sm:p-5" : "p-5"}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#00000014] pb-3">
        <span className="text-[14px] font-medium text-[#171717]">{title}</span>
        <button
          type="button"
          onClick={handleFillSample}
          className="inline-flex min-h-[30px] items-center rounded-[6px] bg-[#FFFFFF] px-2.5 text-[12px] font-medium text-[#171717] shadow-[0_0_0_1px_rgb(235,235,235)] transition-colors duration-150 hover:bg-[#F2F2F2] cursor-pointer vibe-focus"
        >
          Fill sample
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="website-url-input"
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#171717]"
            >
              <Globe className="h-3.5 w-3.5 text-[#4D4D4D]" />
              Public Website URL <span className="text-red-600">*</span>
            </label>
            <Input
              id="website-url-input"
              type="url"
              placeholder="https://example.com"
              value={websiteInput}
              onChange={(e) => {
                setWebsiteInput(e.target.value);
                if (websiteError) setWebsiteError(null);
              }}
              aria-invalid={Boolean(websiteError)}
            />
            {websiteError && (
              <p className="text-[12px] text-red-600">{websiteError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="repo-url-input"
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#171717]"
            >
              <GitBranch className="h-3.5 w-3.5 text-[#4D4D4D]" />
              GitHub Repository URL <span className="font-normal text-[#8F8F8F]">(optional)</span>
            </label>
            <Input
              id="repo-url-input"
              type="text"
              placeholder="https://github.com/owner/repo"
              value={repoInput}
              onChange={(e) => {
                setRepoInput(e.target.value);
                if (repoError) setRepoError(null);
              }}
              aria-invalid={Boolean(repoError)}
            />
            {repoError && <p className="text-[12px] text-red-600">{repoError}</p>}
          </div>
        </div>

        {statusMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[12px] text-[#4D4D4D]">
            {usingSampleTarget
              ? "Sample mode: runs all 5 real analyzers on a multi-issue sample site & repo"
              : "SSRF-protected · Respects robots.txt · Same-origin bounded crawl"}
          </p>
          <Button type="submit" disabled={submitting} className="vibe-btn-primary">
            {submitting ? "Starting scan..." : submitLabel}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}

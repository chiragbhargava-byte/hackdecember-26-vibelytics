import { validatePublicUrl } from '@/lib/security/url-guard';
import { crawlWebsite } from '@/lib/crawler/website-crawler';
import { inspectPagesWithPlaywright } from '@/lib/crawler/playwright-inspector';
import { runFrontendEngine } from '@/lib/engines/frontend-engine';
import { runPerformanceEngine } from '@/lib/engines/performance-engine';
import { runSecurityEngine } from '@/lib/engines/security-engine';
import { runApiNetworkEngine } from '@/lib/engines/api-network-engine';
import { generateWebsiteAiExplanation } from '@/lib/ai/website-explainer';
import {
  createWebsiteScanRecord,
  getWebsiteScanRecord,
  updateWebsiteScanRecord,
} from '@/lib/store/website-scan-store';
import type {
  StageLogEntry,
  WebsiteScanRecord,
  WebsiteScanStage,
} from '@/lib/types/website-scan';

export interface StartWebsiteScanOptions {
  repoUrl?: string;
  maxPages?: number;
  maxBrowserPages?: number;
  background?: boolean;
  skipBrowser?: boolean;
}

function pushStage(
  scanId: string,
  stage: WebsiteScanStage,
  label: string,
  progressPercent: number,
  detail?: string,
) {
  const existing = getWebsiteScanRecord(scanId);
  if (!existing) return;
  const now = new Date().toISOString();
  const prevLog: StageLogEntry[] = existing.stageLog.map((entry) =>
    entry.status === 'running'
      ? { ...entry, status: 'completed', finishedAt: now }
      : entry,
  );
  prevLog.push({
    stage,
    label,
    status: 'running',
    detail,
    startedAt: now,
  });

  updateWebsiteScanRecord(scanId, {
    status: 'running',
    stage,
    progressPercent,
    stageMessage: detail ?? label,
    stageLog: prevLog,
  });
}

function finalizeStageLog(scanId: string, finalStatus: 'completed' | 'failed', detail?: string) {
  const existing = getWebsiteScanRecord(scanId);
  if (!existing) return;
  const now = new Date().toISOString();
  const nextLog: StageLogEntry[] = existing.stageLog.map((entry) =>
    entry.status === 'running'
      ? { ...entry, status: finalStatus, detail: detail ?? entry.detail, finishedAt: now }
      : entry,
  );
  updateWebsiteScanRecord(scanId, { stageLog: nextLog });
}

export async function startWebsiteScan(
  rawUrl: string,
  options: StartWebsiteScanOptions = {},
): Promise<WebsiteScanRecord> {
  const startedAt = Date.now();
  let initialHost = rawUrl;
  try {
    const candidate = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    initialHost = new URL(candidate).hostname;
  } catch {
    // will fail in validation stage below
  }

  const record = createWebsiteScanRecord({
    targetUrl: rawUrl.trim(),
    hostname: initialHost,
    repoUrl: options.repoUrl?.trim() || undefined,
  });

  const run = async (): Promise<WebsiteScanRecord> => {
    try {
      // Stage 1: Validate target & SSRF guard
      pushStage(record.id, 'validating_target', 'Validating target URL & DNS', 5);
      const guard = await validatePublicUrl(rawUrl);
      if (!guard.ok) {
        finalizeStageLog(record.id, 'failed', guard.error);
        return updateWebsiteScanRecord(record.id, {
          status: 'failed',
          stage: 'failed',
          stageMessage: guard.error,
          error: guard.error,
          durationMs: Date.now() - startedAt,
        })!;
      }

      updateWebsiteScanRecord(record.id, {
        targetUrl: guard.normalizedUrl,
        finalUrl: guard.normalizedUrl,
        hostname: guard.hostname,
      });

      // Stage 2-4: Fetch homepage, discover links, crawl website
      pushStage(record.id, 'fetching_homepage', 'Fetching homepage', 12, `GET ${guard.normalizedUrl}`);
      const crawl = await crawlWebsite(guard.normalizedUrl, {
        maxPages: options.maxPages ?? 10,
        maxDepth: 3,
        onProgress: ({ crawled, discovered, currentUrl }) => {
          const pct = Math.min(48, 16 + Math.round((crawled / Math.max(1, options.maxPages ?? 10)) * 32));
          updateWebsiteScanRecord(record.id, {
            stage: crawled === 0 ? 'discovering_pages' : 'crawling_website',
            progressPercent: pct,
            pagesCrawled: crawled,
            pagesDiscovered: discovered,
            stageMessage: `Crawling ${currentUrl} (${crawled}/${discovered} discovered)`,
          });
        },
      });

      updateWebsiteScanRecord(record.id, {
        finalUrl: crawl.finalStartUrl,
        hostname: new URL(crawl.finalStartUrl).hostname,
        pages: crawl.pages,
        crawlMap: crawl.crawlMap,
        pagesCrawled: crawl.pages.length,
        pagesDiscovered: crawl.crawlMap.pagesDiscovered,
      });

      // Check if homepage itself failed completely
      const reachablePages = crawl.pages.filter((p) => p.statusCode > 0 && p.statusCode < 400);
      if (reachablePages.length === 0) {
        const homeErr =
          crawl.pages[0]?.fetchError ??
          (crawl.pages[0]?.statusCode
            ? `Target returned HTTP ${crawl.pages[0].statusCode}`
            : 'Target website was unreachable.');
        finalizeStageLog(record.id, 'failed', homeErr);
        return updateWebsiteScanRecord(record.id, {
          status: 'failed',
          stage: 'failed',
          progressPercent: 100,
          stageMessage: homeErr,
          error: homeErr,
          durationMs: Date.now() - startedAt,
        })!;
      }

      // Stage 5-7: Launch Playwright & inspect rendered pages + network
      let browserResult;
      if (!options.skipBrowser) {
        pushStage(record.id, 'launching_browser', 'Launching headless Chromium', 52);
        const browserTargetUrls = reachablePages.slice(0, options.maxBrowserPages ?? 4).map((p) => p.finalUrl);
        browserResult = await inspectPagesWithPlaywright(browserTargetUrls, crawl.origin, {
          maxPages: options.maxBrowserPages ?? 4,
          onPageProgress: (pageUrl, idx, total) => {
            const pct = 55 + Math.round((idx / Math.max(1, total)) * 20);
            updateWebsiteScanRecord(record.id, {
              stage: idx === total ? 'collecting_network' : 'inspecting_pages',
              progressPercent: pct,
              pagesInspectedInBrowser: idx,
              stageMessage: `Inspecting rendered page ${idx}/${total}: ${pageUrl}`,
            });
          },
        });
        updateWebsiteScanRecord(record.id, {
          browser: browserResult,
          pagesInspectedInBrowser: browserResult.pagesInspected,
        });
      }

      // Stage 8: Run deterministic analysis engines
      pushStage(record.id, 'running_engines', 'Running frontend, performance, security & API engines', 78);
      const frontend = runFrontendEngine(record.id, crawl.pages, browserResult);
      const performance = runPerformanceEngine(record.id, crawl.pages, browserResult);
      const security = runSecurityEngine(record.id, crawl.pages);
      const apiNetwork = runApiNetworkEngine(record.id, browserResult);

      const engines = [frontend.summary, performance.summary, security.summary, apiNetwork.summary];
      const allFindings = [
        ...frontend.findings,
        ...performance.findings,
        ...security.findings,
        ...apiNetwork.findings,
      ];
      const allEvidence = [
        ...frontend.evidence,
        ...performance.evidence,
        ...security.evidence,
        ...apiNetwork.evidence,
      ];

      // Stage 9: AI Explanation grounded in real evidence
      pushStage(record.id, 'generating_ai', 'Generating evidence-grounded explanation', 88);
      const aiExplanation = await generateWebsiteAiExplanation({
        hostname: new URL(crawl.finalStartUrl).hostname,
        targetUrl: crawl.finalStartUrl,
        pagesCrawled: crawl.pages.length,
        pagesInspectedInBrowser: browserResult?.pagesInspected ?? 0,
        findings: allFindings,
        evidence: allEvidence,
      });

      // Stage 10: Validate findings against collected evidence IDs
      pushStage(record.id, 'validating_findings', 'Validating finding-to-evidence integrity', 94);
      const validEvidenceIds = new Set(allEvidence.map((e) => e.id));
      const validatedFindings = allFindings.filter(
        (f) => f.evidenceIds.length > 0 && f.evidenceIds.every((id) => validEvidenceIds.has(id)),
      );

      // Stage 11: Build final report
      pushStage(record.id, 'building_report', 'Building final report', 98);
      const scoredEngines = engines.filter((e) => e.score !== null).map((e) => e.score as number);
      const healthScore =
        scoredEngines.length > 0
          ? Math.round(scoredEngines.reduce((a, b) => a + b, 0) / scoredEngines.length)
          : null;

      const notAssessedChecks: string[] = [
        'Authenticated user flows and form submissions',
        'Active penetration testing / exploit verification',
        'Server-side source code internals (unless separately scanned)',
      ];
      if (!browserResult?.available) {
        notAssessedChecks.push('Playwright browser diagnostics, JS console errors, Core Web Vitals & responsive overflow');
      }

      const limitations = Array.from(new Set(engines.flatMap((e) => e.limitations)));
      const hasPartialFailure =
        crawl.crawlMap.pagesFailed > 0 || (browserResult !== undefined && !browserResult.available);
      const finalStatus = hasPartialFailure ? 'partial' : 'completed';

      finalizeStageLog(record.id, 'completed', `${validatedFindings.length} finding(s) verified`);
      const completedAt = new Date().toISOString();

      return updateWebsiteScanRecord(record.id, {
        status: finalStatus,
        stage: finalStatus,
        progressPercent: 100,
        stageMessage:
          finalStatus === 'completed'
            ? `Completed scan of ${crawl.pages.length} page(s)`
            : `Completed partial scan of ${crawl.pages.length} page(s) (${crawl.crawlMap.pagesFailed} failed)`,
        healthScore,
        engines,
        findings: validatedFindings,
        evidence: allEvidence,
        aiExplanation,
        notAssessedChecks,
        limitations,
        completedAt,
        durationMs: Date.now() - startedAt,
      })!;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected scan error';
      finalizeStageLog(record.id, 'failed', msg);
      return updateWebsiteScanRecord(record.id, {
        status: 'failed',
        stage: 'failed',
        progressPercent: 100,
        stageMessage: msg,
        error: msg,
        durationMs: Date.now() - startedAt,
      })!;
    }
  };

  if (options.background) {
    void run();
    return record;
  }
  return run();
}

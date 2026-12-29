import { validatePublicUrl } from '@/lib/security/url-guard';
import { crawlWebsite } from '@/lib/crawler/website-crawler';
import { inspectPagesWithPlaywright } from '@/lib/crawler/playwright-inspector';
import { runFrontendEngine } from '@/lib/engines/frontend-engine';
import { runPerformanceEngine } from '@/lib/engines/performance-engine';
import { runSecurityEngine } from '@/lib/engines/security-engine';
import { runApiNetworkEngine } from '@/lib/engines/api-network-engine';
import { runSeoEngine } from '@/lib/engines/seo-engine';
import { parseGitHubRepoUrl } from '@/lib/github/url-parser';
import { fetchBoundedSnapshot } from '@/lib/github/snapshot';
import { DEMO_REPO_URL, getDemoRepoSnapshot } from '@/lib/fixtures/demo-repo';
import { getSampleWebsiteData, SAMPLE_WEBSITE_URL } from '@/lib/fixtures/sample-website';
import { runDiscovery } from '@/lib/analyzers/discovery';
import { runSecretsAnalyzer } from '@/lib/analyzers/secrets';
import { extractApiSurface } from '@/lib/analyzers/api-extractor';
import { analyzeSqlMigrations } from '@/lib/analyzers/sql-migrations';
import { correlateCrossLayer } from '@/lib/correlation/correlator';
import { generateWebsiteAiExplanation } from '@/lib/ai/website-explainer';
import {
  createWebsiteScanRecord,
  getWebsiteScanRecord,
  updateWebsiteScanRecord,
} from '@/lib/store/website-scan-store';
import type {
  AnalysisCategory,
  EngineSummary,
  StageLogEntry,
  WebsiteEvidence,
  WebsiteFinding,
  WebsiteScanRecord,
  WebsiteScanStage,
} from '@/lib/types/website-scan';

export interface StartWebsiteScanOptions {
  repoUrl?: string;
  ownerSessionId?: string;
  maxPages?: number;
  maxBrowserPages?: number;
  overallTimeoutMs?: number;
  scheduleBackground?: (task: () => Promise<WebsiteScanRecord>) => void;
  skipBrowser?: boolean;
}

function calcPillarScore(findings: WebsiteFinding[]): number {
  const penalties = { critical: 30, high: 15, medium: 8, low: 3, info: 0 };
  const total = findings.reduce((acc, f) => acc + penalties[f.severity], 0);
  return Math.max(0, 100 - total);
}

async function pushStage(
  scanId: string,
  stage: WebsiteScanStage,
  label: string,
  progressPercent: number,
  detail?: string,
) {
  const existing = await getWebsiteScanRecord(scanId);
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

  await updateWebsiteScanRecord(scanId, {
    status: 'running',
    stage,
    progressPercent,
    stageMessage: detail ?? label,
    stageLog: prevLog,
  });
}

async function finalizeStageLog(scanId: string, finalStatus: 'completed' | 'failed', detail?: string) {
  const existing = await getWebsiteScanRecord(scanId);
  if (!existing) return;
  const now = new Date().toISOString();
  const nextLog: StageLogEntry[] = existing.stageLog.map((entry) =>
    entry.status === 'running'
      ? { ...entry, status: finalStatus, detail: detail ?? entry.detail, finishedAt: now }
      : entry,
  );
  await updateWebsiteScanRecord(scanId, { stageLog: nextLog });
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

  const record = await createWebsiteScanRecord({
    targetUrl: rawUrl.trim(),
    hostname: initialHost,
    repoUrl: options.repoUrl?.trim() || undefined,
    ownerSessionId: options.ownerSessionId,
  });

  const overallTimeoutMs = options.overallTimeoutMs ?? (process.env.VERCEL ? 50_000 : 90_000);

  const executeScan = async (): Promise<WebsiteScanRecord> => {
    try {
      // Stage 1: Validate target & SSRF guard
      await pushStage(record.id, 'validating_target', 'Validating target URL & DNS', 5);
      const guard = await validatePublicUrl(rawUrl);
      if (!guard.ok) {
        await finalizeStageLog(record.id, 'failed', guard.error);
        return (await updateWebsiteScanRecord(record.id, {
          status: 'failed',
          stage: 'failed',
          stageMessage: guard.error,
          error: guard.error,
          durationMs: Date.now() - startedAt,
        }))!;
      }

      await updateWebsiteScanRecord(record.id, {
        targetUrl: guard.normalizedUrl,
        finalUrl: guard.normalizedUrl,
        hostname: guard.hostname,
      });

      // Stage 2-4: Fetch homepage, discover links, crawl website
      await pushStage(record.id, 'fetching_homepage', 'Fetching homepage', 12, `GET ${guard.normalizedUrl}`);
      const crawl = await crawlWebsite(guard.normalizedUrl, {
        maxPages: options.maxPages ?? 10,
        maxDepth: 3,
        onProgress: ({ crawled, discovered, currentUrl }) => {
          const pct = Math.min(45, 16 + Math.round((crawled / Math.max(1, options.maxPages ?? 10)) * 29));
          void updateWebsiteScanRecord(record.id, {
            stage: crawled === 0 ? 'discovering_pages' : 'crawling_website',
            progressPercent: pct,
            pagesCrawled: crawled,
            pagesDiscovered: discovered,
            stageMessage: `Crawling ${currentUrl} (${crawled}/${discovered} discovered)`,
          });
        },
      });

      await updateWebsiteScanRecord(record.id, {
        finalUrl: crawl.finalStartUrl,
        hostname: new URL(crawl.finalStartUrl).hostname,
        pages: crawl.pages,
        crawlMap: crawl.crawlMap,
        pagesCrawled: crawl.pages.length,
        pagesDiscovered: crawl.crawlMap.pagesDiscovered,
      });

      const reachablePages = crawl.pages.filter((p) => p.statusCode > 0 && p.statusCode < 400);
      if (reachablePages.length === 0) {
        const homeErr =
          crawl.pages[0]?.fetchError ??
          (crawl.pages[0]?.statusCode
            ? `Target returned HTTP ${crawl.pages[0].statusCode}`
            : 'Target website was unreachable.');
        await finalizeStageLog(record.id, 'failed', homeErr);
        return (await updateWebsiteScanRecord(record.id, {
          status: 'failed',
          stage: 'failed',
          progressPercent: 100,
          stageMessage: homeErr,
          error: homeErr,
          durationMs: Date.now() - startedAt,
        }))!;
      }

      // Stage 5-7: Launch Playwright & inspect rendered pages + network
      let browserResult;
      if (!options.skipBrowser) {
        await pushStage(record.id, 'launching_browser', 'Launching headless Chromium', 48);
        const browserTargetUrls = reachablePages.slice(0, options.maxBrowserPages ?? 4).map((p) => p.finalUrl);
        browserResult = await inspectPagesWithPlaywright(browserTargetUrls, crawl.origin, {
          maxPages: options.maxBrowserPages ?? 4,
          onPageProgress: (pageUrl, idx, total) => {
            const pct = 50 + Math.round((idx / Math.max(1, total)) * 18);
            void updateWebsiteScanRecord(record.id, {
              stage: idx === total ? 'collecting_network' : 'inspecting_pages',
              progressPercent: pct,
              pagesInspectedInBrowser: idx,
              stageMessage: `Inspecting rendered page ${idx}/${total}: ${pageUrl}`,
            });
          },
        });
        await updateWebsiteScanRecord(record.id, {
          browser: browserResult,
          pagesInspectedInBrowser: browserResult.pagesInspected,
        });
      }

      // Stage 8: Run 5-layer analysis engines (Live URL + optional GitHub repo)
      await pushStage(record.id, 'running_engines', 'Running Frontend, Backend, Database, Security & SEO engines', 72);
      const frontend = runFrontendEngine(record.id, crawl.pages, browserResult);
      const performance = runPerformanceEngine(record.id, crawl.pages, browserResult);
      const security = runSecurityEngine(record.id, crawl.pages);
      const apiNetwork = runApiNetworkEngine(record.id, browserResult);
      const seo = runSeoEngine(record.id, crawl.pages, crawl.robots.found);

      const repoFindings: WebsiteFinding[] = [];
      const repoEvidence: WebsiteEvidence[] = [];
      let repoInspected = false;
      let repoLimitations: string[] = [];
      let dbStatus: EngineSummary['status'] = 'not_assessed';
      let dbLimitations: string[] = [
        'No GitHub repository URL provided; SQL migrations and backend schema drift were not assessed.',
      ];

      if (record.repoUrl) {
        const parsedRepo = parseGitHubRepoUrl(record.repoUrl);
        if (!parsedRepo.ok) {
          await updateWebsiteScanRecord(record.id, { repoError: parsedRepo.error });
          repoLimitations.push(`GitHub repo skipped: ${parsedRepo.error}`);
        } else {
          try {
            await updateWebsiteScanRecord(record.id, {
              stageMessage: `Fetching commit-pinned snapshot from ${parsedRepo.owner}/${parsedRepo.repo}`,
            });
            const snapshot = await fetchBoundedSnapshot({
              owner: parsedRepo.owner,
              repo: parsedRepo.repo,
              ref: parsedRepo.ref,
            });
            const discovery = runDiscovery(snapshot);
            const secrets = runSecretsAnalyzer(record.id, snapshot);
            const api = extractApiSurface(record.id, snapshot);
            const sql = analyzeSqlMigrations(record.id, snapshot);
            const correlated = correlateCrossLayer({
              scanId: record.id,
              frontendCalls: api.frontendCalls,
              backendRoutes: api.backendRoutes,
              tables: sql.tables,
              sqlRefs: sql.sqlRefs,
            });

            repoInspected = true;
            await updateWebsiteScanRecord(record.id, {
              repoCommitSha: snapshot.commitSha,
              repoRef: snapshot.ref,
              repoFrameworks: discovery.frameworks,
              repoFilesScanned: snapshot.files.length,
            });

            const now = new Date().toISOString();
            const mapRepoEvidence = (
              ev: (typeof secrets.evidence)[number],
              category: AnalysisCategory,
            ): WebsiteEvidence => ({
              id: `repo-${ev.id}`,
              scanId: record.id,
              category,
              type: ev.type === 'env_exposure' ? 'response_secret' : 'dom_issue',
              pageUrl: `${parsedRepo.canonicalUrl}/blob/${snapshot.commitSha.slice(0, 7)}/${ev.filePath}#L${ev.lineStart}`,
              summary: `${ev.filePath}:${ev.lineStart}-${ev.lineEnd}`,
              rawValue: ev.excerpt,
              timestamp: now,
            });

            for (const ev of secrets.evidence) repoEvidence.push(mapRepoEvidence(ev, 'security'));
            for (const ev of api.evidence) repoEvidence.push(mapRepoEvidence(ev, 'backend'));
            for (const ev of sql.evidence) repoEvidence.push(mapRepoEvidence(ev, 'database'));

            for (const f of [...secrets.findings, ...sql.findings, ...correlated.findings]) {
              const category: AnalysisCategory =
                f.category === 'secrets'
                  ? 'security'
                  : f.category === 'database'
                    ? 'database'
                    : 'backend';
              repoFindings.push({
                id: `repo-${f.id}`,
                scanId: record.id,
                engine: category,
                ruleId: f.ruleId,
                severity: f.severity,
                confidence: f.confidence,
                status: f.status,
                title: f.title,
                summary: f.description,
                impact: 'Detected in commit-pinned GitHub source snapshot.',
                pageUrl: f.filePath
                  ? `${parsedRepo.owner}/${parsedRepo.repo}:${f.filePath}${f.lineStart ? `:${f.lineStart}` : ''}`
                  : parsedRepo.canonicalUrl,
                evidenceIds: f.evidenceIds.map((id) => `repo-${id}`),
                recommendation: f.recommendation,
                detectedAt: now,
              });
            }

            dbStatus = sql.tables.length > 0 ? 'completed' : 'partial';
            dbLimitations = sql.engine.limitations;
            if (snapshot.warnings.length > 0) repoLimitations.push(...snapshot.warnings);
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'GitHub snapshot failed';
            await updateWebsiteScanRecord(record.id, { repoError: msg });
            repoLimitations.push(`GitHub inspection failed: ${msg}`);
            dbStatus = 'failed';
            dbLimitations = [`GitHub database inspection failed: ${msg}`];
          }
        }
      }

      const allFindings = [
        ...frontend.findings,
        ...performance.findings,
        ...security.findings,
        ...apiNetwork.findings,
        ...seo.findings,
        ...repoFindings,
      ];
      const allEvidence = [
        ...frontend.evidence,
        ...performance.evidence,
        ...security.evidence,
        ...apiNetwork.evidence,
        ...seo.evidence,
        ...repoEvidence,
      ];

      const frontendFindings = allFindings.filter((f) => f.engine === 'frontend');
      const backendFindings = allFindings.filter((f) => f.engine === 'backend');
      const dbFindings = allFindings.filter((f) => f.engine === 'database');
      const secFindings = allFindings.filter((f) => f.engine === 'security');
      const seoFindings = allFindings.filter((f) => f.engine === 'seo');

      const engines: EngineSummary[] = [
        {
          id: 'frontend',
          name: 'Frontend & Performance',
          description: 'Live DOM, accessibility, console errors, mobile overflow & Paint timings.',
          status: browserResult?.available ? 'completed' : 'partial',
          score: calcPillarScore(frontendFindings),
          issuesCount: frontendFindings.length,
          limitations: [...frontend.summary.limitations, ...performance.summary.limitations],
        },
        {
          id: 'backend',
          name: 'Backend & APIs',
          description: 'Live API/network requests & CORS + GitHub route contract checks.',
          status:
            browserResult?.available && repoInspected
              ? 'completed'
              : browserResult?.available || repoInspected
                ? 'partial'
                : 'not_assessed',
          score:
            browserResult?.available || repoInspected
              ? calcPillarScore(backendFindings)
              : null,
          issuesCount: backendFindings.length,
          limitations: [
            ...apiNetwork.summary.limitations,
            ...(repoInspected ? [] : ['GitHub backend route files not inspected.']),
          ],
        },
        {
          id: 'database',
          name: 'Database & Schema',
          description: 'SQL migration declarations compared against backend query references.',
          status: dbStatus,
          score: dbStatus === 'completed' || dbStatus === 'partial' ? calcPillarScore(dbFindings) : null,
          issuesCount: dbFindings.length,
          limitations: dbLimitations,
        },
        {
          id: 'security',
          name: 'Security',
          description: 'Live HTTPS/headers/mixed content + GitHub redacted secrets & client env exposure.',
          status: 'completed',
          score: calcPillarScore(secFindings),
          issuesCount: secFindings.length,
          limitations: [...security.summary.limitations, ...repoLimitations],
        },
        seo.summary,
      ];

      // Stage 9: AI Explanation grounded in real evidence (Gemma priority + fallback)
      await pushStage(record.id, 'generating_ai', 'Generating evidence-grounded Gemma explanation', 88);
      const aiExplanation = await generateWebsiteAiExplanation({
        hostname: new URL(crawl.finalStartUrl).hostname,
        targetUrl: crawl.finalStartUrl,
        pagesCrawled: crawl.pages.length,
        pagesInspectedInBrowser: browserResult?.pagesInspected ?? 0,
        findings: allFindings,
        evidence: allEvidence,
      });

      // Stage 10: Validate findings against collected evidence IDs
      await pushStage(record.id, 'validating_findings', 'Validating finding-to-evidence integrity', 94);
      const validEvidenceIds = new Set(allEvidence.map((e) => e.id));
      const validatedFindings = allFindings.filter(
        (f) => f.evidenceIds.length > 0 && f.evidenceIds.every((id) => validEvidenceIds.has(id)),
      );

      // Stage 11: Build final report
      await pushStage(record.id, 'building_report', 'Building final 5-layer report', 98);
      const scoredEngines = engines.filter((e) => e.score !== null).map((e) => e.score as number);
      const healthScore =
        scoredEngines.length > 0
          ? Math.round(scoredEngines.reduce((a, b) => a + b, 0) / scoredEngines.length)
          : null;

      const notAssessedChecks: string[] = [
        'Authenticated user flows and destructive form submissions',
        'Active penetration testing / live database connections',
      ];
      if (!browserResult?.available) {
        notAssessedChecks.push('Playwright Chromium diagnostics, JS console errors, Paint timings & mobile overflow');
      }
      if (!repoInspected) {
        notAssessedChecks.push('GitHub source-level secrets, backend route matching & SQL migration schema drift');
      }

      const limitations = Array.from(new Set(engines.flatMap((e) => e.limitations)));
      const hasPartialFailure =
        crawl.crawlMap.pagesFailed > 0 || (browserResult !== undefined && !browserResult.available);
      const finalStatus = hasPartialFailure ? 'partial' : 'completed';

      await finalizeStageLog(record.id, 'completed', `${validatedFindings.length} finding(s) verified`);
      const completedAt = new Date().toISOString();

      return (await updateWebsiteScanRecord(record.id, {
        status: finalStatus,
        stage: finalStatus,
        progressPercent: 100,
        stageMessage:
          finalStatus === 'completed'
            ? `Completed 5-layer audit of ${crawl.pages.length} page(s)`
            : `Completed partial audit of ${crawl.pages.length} page(s)`,
        healthScore,
        engines,
        findings: validatedFindings,
        evidence: allEvidence,
        aiExplanation,
        notAssessedChecks,
        limitations,
        completedAt,
        durationMs: Date.now() - startedAt,
      }))!;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected scan error';
      await finalizeStageLog(record.id, 'failed', msg);
      return (await updateWebsiteScanRecord(record.id, {
        status: 'failed',
        stage: 'failed',
        progressPercent: 100,
        stageMessage: msg,
        error: msg,
        durationMs: Date.now() - startedAt,
      }))!;
    }
  };

  const run = async (): Promise<WebsiteScanRecord> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        executeScan(),
        new Promise<WebsiteScanRecord>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Scan timed out after ${Math.round(overallTimeoutMs / 1000)}s.`)),
            overallTimeoutMs,
          );
        }),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scan timed out.';
      await finalizeStageLog(record.id, 'failed', msg);
      return (await updateWebsiteScanRecord(record.id, {
        status: 'failed',
        stage: 'failed',
        progressPercent: 100,
        stageMessage: msg,
        error: msg,
        durationMs: Date.now() - startedAt,
      }))!;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  if (options.scheduleBackground) {
    options.scheduleBackground(run);
    return record;
  }
  return run();
}

export async function startSampleWebsiteScan(options: {
  ownerSessionId?: string;
  scheduleBackground?: (task: () => Promise<WebsiteScanRecord>) => void;
} = {}): Promise<WebsiteScanRecord> {
  const startedAt = Date.now();
  const record = await createWebsiteScanRecord({
    targetUrl: SAMPLE_WEBSITE_URL,
    hostname: 'sample.vibelytics.dev',
    repoUrl: DEMO_REPO_URL,
    ownerSessionId: options.ownerSessionId,
  });

  const runSample = async (): Promise<WebsiteScanRecord> => {
    const sample = getSampleWebsiteData();
    const snapshot = getDemoRepoSnapshot();

    await pushStage(record.id, 'running_engines', 'Running 5-layer sample audit (all problem types)', 65);
    await updateWebsiteScanRecord(record.id, {
      finalUrl: 'https://sample.vibelytics.dev/',
      pages: sample.pages,
      crawlMap: sample.crawlMap,
      browser: sample.browser,
      pagesCrawled: sample.pages.length,
      pagesDiscovered: sample.crawlMap.pagesDiscovered,
      pagesInspectedInBrowser: sample.browser.pagesInspected,
      repoCommitSha: snapshot.commitSha,
      repoRef: snapshot.ref,
      repoFrameworks: ['Next.js', 'React'],
      repoFilesScanned: snapshot.files.length,
    });

    const frontend = runFrontendEngine(record.id, sample.pages, sample.browser);
    const performance = runPerformanceEngine(record.id, sample.pages, sample.browser);
    const security = runSecurityEngine(record.id, sample.pages);
    const apiNetwork = runApiNetworkEngine(record.id, sample.browser);
    const seo = runSeoEngine(record.id, sample.pages, sample.robotsFound);

    const secrets = runSecretsAnalyzer(record.id, snapshot);
    const api = extractApiSurface(record.id, snapshot);
    const sql = analyzeSqlMigrations(record.id, snapshot);
    const correlated = correlateCrossLayer({
      scanId: record.id,
      frontendCalls: api.frontendCalls,
      backendRoutes: api.backendRoutes,
      tables: sql.tables,
      sqlRefs: sql.sqlRefs,
    });

    const now = new Date().toISOString();
    const mapRepoEvidence = (
      ev: (typeof secrets.evidence)[number],
      category: AnalysisCategory,
    ): WebsiteEvidence => ({
      id: `repo-${ev.id}`,
      scanId: record.id,
      category,
      type: ev.type === 'env_exposure' ? 'response_secret' : 'dom_issue',
      pageUrl: `${DEMO_REPO_URL}/blob/${snapshot.commitSha.slice(0, 7)}/${ev.filePath}#L${ev.lineStart}`,
      summary: `${ev.filePath}:${ev.lineStart}-${ev.lineEnd}`,
      rawValue: ev.excerpt,
      timestamp: now,
    });

    const repoEvidence: WebsiteEvidence[] = [
      ...secrets.evidence.map((ev) => mapRepoEvidence(ev, 'security')),
      ...api.evidence.map((ev) => mapRepoEvidence(ev, 'backend')),
      ...sql.evidence.map((ev) => mapRepoEvidence(ev, 'database')),
    ];

    const repoFindings: WebsiteFinding[] = [...secrets.findings, ...sql.findings, ...correlated.findings].map((f) => {
      const category: AnalysisCategory =
        f.category === 'secrets'
          ? 'security'
          : f.category === 'database'
            ? 'database'
            : 'backend';
      return {
        id: `repo-${f.id}`,
        scanId: record.id,
        engine: category,
        ruleId: f.ruleId,
        severity: f.severity,
        confidence: f.confidence,
        status: f.status,
        title: f.title,
        summary: f.description,
        impact: 'Detected in sample GitHub repository snapshot.',
        pageUrl: f.filePath
          ? `vibelytics-demo/pulseboard-ai:${f.filePath}${f.lineStart ? `:${f.lineStart}` : ''}`
          : DEMO_REPO_URL,
        evidenceIds: f.evidenceIds.map((id) => `repo-${id}`),
        recommendation: f.recommendation,
        detectedAt: now,
      };
    });

    const allFindings = [
      ...frontend.findings,
      ...performance.findings,
      ...security.findings,
      ...apiNetwork.findings,
      ...seo.findings,
      ...repoFindings,
    ];
    const allEvidence = [
      ...frontend.evidence,
      ...performance.evidence,
      ...security.evidence,
      ...apiNetwork.evidence,
      ...seo.evidence,
      ...repoEvidence,
    ];

    const byCat = (cat: AnalysisCategory) => allFindings.filter((f) => f.engine === cat);
    const engines: EngineSummary[] = [
      {
        id: 'frontend',
        name: 'Frontend & Performance',
        description: 'Live DOM, accessibility, console errors, mobile overflow & Paint timings.',
        status: 'completed',
        score: calcPillarScore(byCat('frontend')),
        issuesCount: byCat('frontend').length,
        limitations: ['Sample target mode: inspected curated multi-issue snapshot.'],
      },
      {
        id: 'backend',
        name: 'Backend & APIs',
        description: 'Live API/network requests & CORS + GitHub route contract checks.',
        status: 'completed',
        score: calcPillarScore(byCat('backend')),
        issuesCount: byCat('backend').length,
        limitations: ['Sample target mode: inspected curated multi-issue snapshot.'],
      },
      {
        id: 'database',
        name: 'Database & Schema',
        description: 'SQL migration RLS checks and backend query column drift.',
        status: 'completed',
        score: calcPillarScore(byCat('database')),
        issuesCount: byCat('database').length,
        limitations: ['Sample target mode: inspected curated multi-issue snapshot.'],
      },
      {
        id: 'security',
        name: 'Security',
        description: 'Live HTTPS/headers/mixed content + GitHub redacted secrets & client env exposure.',
        status: 'completed',
        score: calcPillarScore(byCat('security')),
        issuesCount: byCat('security').length,
        limitations: ['Sample target mode: inspected curated multi-issue snapshot.'],
      },
      seo.summary,
    ];

    await pushStage(record.id, 'generating_ai', 'Generating Gemma explanation for sample audit', 88);
    const aiExplanation = await generateWebsiteAiExplanation({
      hostname: 'sample.vibelytics.dev',
      targetUrl: SAMPLE_WEBSITE_URL,
      pagesCrawled: sample.pages.length,
      pagesInspectedInBrowser: sample.browser.pagesInspected,
      findings: allFindings,
      evidence: allEvidence,
    });

    const validIds = new Set(allEvidence.map((e) => e.id));
    const validatedFindings = allFindings.filter(
      (f) => f.evidenceIds.length > 0 && f.evidenceIds.every((id) => validIds.has(id)),
    );
    const scored = engines.filter((e) => e.score !== null).map((e) => e.score as number);
    const healthScore =
      scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;

    await finalizeStageLog(record.id, 'completed', `${validatedFindings.length} sample finding(s) generated`);
    return (await updateWebsiteScanRecord(record.id, {
      status: 'completed',
      stage: 'completed',
      progressPercent: 100,
      stageMessage: `Completed 5-layer sample audit (${validatedFindings.length} findings)`,
      healthScore,
      engines,
      findings: validatedFindings,
      evidence: allEvidence,
      aiExplanation,
      notAssessedChecks: ['Sample mode: ran all 5 real analyzers on the built-in multi-issue sample target.'],
      limitations: ['Sample target (sample.vibelytics.dev + vibelytics-demo/pulseboard-ai) for demonstration.'],
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    }))!;
  };

  if (options.scheduleBackground) {
    options.scheduleBackground(runSample);
    return record;
  }
  return runSample();
}

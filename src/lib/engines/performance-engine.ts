import type {
  BrowserInspectionResult,
  CrawledPage,
  EngineSummary,
  WebsiteEvidence,
  WebsiteFinding,
} from '@/lib/types/website-scan';

function calcScore(findings: WebsiteFinding[]): number {
  const penalties = { critical: 30, high: 15, medium: 8, low: 3, info: 0 };
  const total = findings.reduce((acc, f) => acc + penalties[f.severity], 0);
  return Math.max(0, 100 - total);
}

export function runPerformanceEngine(
  scanId: string,
  pages: CrawledPage[],
  browser?: BrowserInspectionResult,
): { findings: WebsiteFinding[]; evidence: WebsiteEvidence[]; summary: EngineSummary } {
  const findings: WebsiteFinding[] = [];
  const evidence: WebsiteEvidence[] = [];
  const now = new Date().toISOString();
  let c = 0;

  const addFinding = (
    item: Omit<WebsiteFinding, 'id' | 'scanId' | 'engine' | 'evidenceIds' | 'detectedAt'>,
    ev: Omit<WebsiteEvidence, 'id' | 'scanId' | 'category' | 'timestamp'>,
  ) => {
    c++;
    const evId = `ev-perf-${c}`;
    evidence.push({ id: evId, scanId, category: 'performance', timestamp: now, ...ev });
    findings.push({
      id: `find-perf-${c}`,
      scanId,
      engine: 'performance',
      evidenceIds: [evId],
      detectedAt: now,
      ...item,
    });
  };

  for (const page of pages) {
    if (!page.robotsAllowed || page.statusCode === 0 || page.statusCode >= 400) continue;

    // Record real HTTP response time evidence
    if (page.responseTimeMs > 1800) {
      addFinding(
        {
          ruleId: 'PERF-SLOW-TTFB',
          severity: page.responseTimeMs > 4000 ? 'high' : 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Slow server response (${page.responseTimeMs} ms) on ${new URL(page.finalUrl).pathname || '/'}`,
          summary: `HTTP GET to ${page.finalUrl} took ${page.responseTimeMs} ms to complete.`,
          impact: 'Delayed initial HTML delivery slows down perceived loading and Core Web Vitals.',
          pageUrl: page.finalUrl,
          recommendation: 'Add caching, optimize server-side data queries, or deploy closer to users via a CDN.',
        },
        {
          type: 'performance_metric',
          pageUrl: page.finalUrl,
          summary: `HTTP response time: ${page.responseTimeMs} ms`,
          rawValue: `${page.responseTimeMs}ms`,
        },
      );
    }

    if (page.sizeBytes > 500_000) {
      const kb = Math.round(page.sizeBytes / 1024);
      addFinding(
        {
          ruleId: 'PERF-LARGE-HTML',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: `Large HTML payload (${kb} KB) on ${new URL(page.finalUrl).pathname || '/'}`,
          summary: `Initial HTML document size is ${kb} KB (over 500 KB threshold).`,
          impact: 'Increases parse time and bandwidth usage on slower mobile connections.',
          pageUrl: page.finalUrl,
          recommendation: 'Reduce inline serialized data or paginate large server-rendered lists.',
        },
        {
          type: 'performance_metric',
          pageUrl: page.finalUrl,
          summary: `HTML size: ${kb} KB`,
          rawValue: `${page.sizeBytes} bytes`,
        },
      );
    }
  }

  // Real browser performance timings (never fabricated)
  if (browser?.available) {
    for (const perf of browser.performance) {
      if (perf.fcpMs !== null && perf.fcpMs > 3000) {
        addFinding(
          {
            ruleId: 'PERF-SLOW-FCP',
            severity: 'medium',
            confidence: 'high',
            status: 'confirmed',
            title: `Slow First Contentful Paint (${perf.fcpMs} ms)`,
            summary: `Browser measured FCP at ${perf.fcpMs} ms on ${perf.pageUrl}.`,
            impact: 'Visitors wait longer before seeing any visual content.',
            pageUrl: perf.pageUrl,
            recommendation: 'Eliminate render-blocking CSS/JS and optimize above-the-fold assets.',
          },
          {
            type: 'performance_metric',
            pageUrl: perf.pageUrl,
            summary: `FCP: ${perf.fcpMs} ms`,
            rawValue: `${perf.fcpMs}ms`,
          },
        );
      }

      if (perf.loadEventMs !== null && perf.loadEventMs > 6000) {
        addFinding(
          {
            ruleId: 'PERF-SLOW-LOAD',
            severity: 'medium',
            confidence: 'high',
            status: 'confirmed',
            title: `Slow page load event (${perf.loadEventMs} ms)`,
            summary: `Navigation Timing loadEventEnd measured at ${perf.loadEventMs} ms on ${perf.pageUrl}.`,
            impact: 'Heavy assets or slow third-party scripts delay full page interactivity.',
            pageUrl: perf.pageUrl,
            recommendation: 'Defer non-critical scripts, compress images, and audit third-party resources.',
          },
          {
            type: 'performance_metric',
            pageUrl: perf.pageUrl,
            summary: `loadEventEnd: ${perf.loadEventMs} ms`,
            rawValue: `${perf.loadEventMs}ms`,
          },
        );
      }

      if (perf.cls !== null && perf.cls > 0.25) {
        addFinding(
          {
            ruleId: 'PERF-HIGH-CLS',
            severity: 'medium',
            confidence: 'high',
            status: 'confirmed',
            title: `High Cumulative Layout Shift (${perf.cls})`,
            summary: `Browser measured CLS at ${perf.cls} on ${perf.pageUrl} (threshold 0.25).`,
            impact: 'Unexpected layout shifts degrade reading and tapping experience.',
            pageUrl: perf.pageUrl,
            recommendation: 'Reserve explicit width/height for images, ads, and dynamically loaded banners.',
          },
          {
            type: 'performance_metric',
            pageUrl: perf.pageUrl,
            summary: `CLS: ${perf.cls}`,
            rawValue: String(perf.cls),
          },
        );
      }

      if (perf.transferSizeBytes !== null && perf.transferSizeBytes > 3_500_000) {
        const mb = (perf.transferSizeBytes / (1024 * 1024)).toFixed(2);
        addFinding(
          {
            ruleId: 'PERF-HEAVY-PAGE',
            severity: 'medium',
            confidence: 'high',
            status: 'confirmed',
            title: `Heavy total page transfer (${mb} MB)`,
            summary: `Browser transferred ${mb} MB across ${perf.resourceCount ?? 0} resources on ${perf.pageUrl}.`,
            impact: 'Increases load time and data usage on mobile networks.',
            pageUrl: perf.pageUrl,
            recommendation: 'Compress/resize images to WebP/AVIF, code-split JS bundles, and enable Brotli/gzip.',
          },
          {
            type: 'performance_metric',
            pageUrl: perf.pageUrl,
            summary: `Total transfer: ${mb} MB (${perf.resourceCount ?? 0} resources)`,
            rawValue: `${perf.transferSizeBytes} bytes`,
          },
        );
      }
    }
  }

  const limitations: string[] = [];
  if (!browser?.available) {
    limitations.push('Browser navigation timing, FCP, LCP, and CLS were not measured (Playwright unavailable).');
  } else {
    limitations.push('Measurements are single-run headless Chromium observations, not Lighthouse lab scores.');
  }

  const assessedPages = pages.filter((p) => p.statusCode > 0 && p.statusCode < 400);
  return {
    findings,
    evidence,
    summary: {
      id: 'performance',
      name: 'Performance & Vitals',
      description: 'Real HTTP response times, payload sizes, Navigation Timing, FCP, LCP & CLS where measurable.',
      status: assessedPages.length === 0 ? 'not_assessed' : browser?.available ? 'completed' : 'partial',
      score: assessedPages.length === 0 ? null : calcScore(findings),
      issuesCount: findings.length,
      limitations,
    },
  };
}

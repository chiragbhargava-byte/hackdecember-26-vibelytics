import type {
  BrowserInspectionResult,
  EngineSummary,
  WebsiteEvidence,
  WebsiteFinding,
} from '@/lib/types/website-scan';

function calcScore(findings: WebsiteFinding[]): number {
  const penalties = { critical: 30, high: 15, medium: 8, low: 3, info: 0 };
  const total = findings.reduce((acc, f) => acc + penalties[f.severity], 0);
  return Math.max(0, 100 - total);
}

export function runApiNetworkEngine(
  scanId: string,
  browser?: BrowserInspectionResult,
): { findings: WebsiteFinding[]; evidence: WebsiteEvidence[]; summary: EngineSummary } {
  const findings: WebsiteFinding[] = [];
  const evidence: WebsiteEvidence[] = [];
  const now = new Date().toISOString();
  let c = 0;

  if (!browser?.available) {
    return {
      findings,
      evidence,
      summary: {
        id: 'api_network',
        name: 'API & Network Analysis',
        description: 'Observed XHR/fetch API requests, failed network resources, CORS errors & third-party calls.',
        status: 'not_assessed',
        score: null,
        issuesCount: 0,
        limitations: ['Playwright browser inspection was unavailable; runtime network requests could not be observed.'],
      },
    };
  }

  const addFinding = (
    item: Omit<WebsiteFinding, 'id' | 'scanId' | 'engine' | 'evidenceIds' | 'detectedAt'>,
    ev: Omit<WebsiteEvidence, 'id' | 'scanId' | 'category' | 'timestamp'>,
  ) => {
    c++;
    const evId = `ev-net-${c}`;
    evidence.push({ id: evId, scanId, category: 'api_network', timestamp: now, ...ev });
    findings.push({
      id: `find-net-${c}`,
      scanId,
      engine: 'api_network',
      evidenceIds: [evId],
      detectedAt: now,
      ...item,
    });
  };

  // Deduplicate failed requests by method + URL + status
  const seenFailed = new Set<string>();
  for (const req of browser.networkEntries) {
    if (!req.failed) continue;
    const key = `${req.method}|${req.requestUrl}|${req.status ?? 'ERR'}`;
    if (seenFailed.has(key)) continue;
    seenFailed.add(key);

    if (req.isApi) {
      addFinding(
        {
          ruleId: 'NET-API-FAILED',
          severity: req.status && req.status >= 500 ? 'high' : 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `API request failed (${req.status ?? req.failureText ?? 'network error'}): ${req.method}`,
          summary: `Request ${req.method} ${req.requestUrl} failed while loading ${req.pageUrl}.`,
          impact: 'Dynamic data or interactive features depending on this endpoint may break.',
          pageUrl: req.pageUrl,
          recommendation: 'Verify the endpoint URL, CORS headers, and server logs for this request.',
        },
        {
          type: 'network_request',
          pageUrl: req.pageUrl,
          summary: `${req.method} ${req.requestUrl} -> ${req.status ?? req.failureText}`,
          rawValue: req.requestUrl,
          statusCode: req.status ?? undefined,
        },
      );
    } else if (['script', 'stylesheet', 'image', 'font'].includes(req.resourceType)) {
      addFinding(
        {
          ruleId: 'NET-ASSET-FAILED',
          severity: req.resourceType === 'script' || req.resourceType === 'stylesheet' ? 'high' : 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Failed ${req.resourceType} request (${req.status ?? req.failureText ?? 'error'})`,
          summary: `Browser failed to load ${req.resourceType} ${req.requestUrl} on ${req.pageUrl}.`,
          impact: 'Missing scripts, styles, or images can degrade rendering or break interactivity.',
          pageUrl: req.pageUrl,
          recommendation: 'Ensure the asset exists, returns HTTP 200, and is not blocked by CSP or CORS.',
        },
        {
          type: 'network_request',
          pageUrl: req.pageUrl,
          summary: `${req.resourceType} ${req.requestUrl} -> ${req.status ?? req.failureText}`,
          rawValue: req.requestUrl,
          statusCode: req.status ?? undefined,
        },
      );
    }
  }

  // CORS-related errors observed in console
  for (const ce of browser.consoleErrors) {
    if (/cors|access-control-allow-origin/i.test(ce.text)) {
      addFinding(
        {
          ruleId: 'NET-CORS-ERROR',
          severity: 'high',
          confidence: 'high',
          status: 'confirmed',
          title: `CORS policy error blocked a browser request`,
          summary: ce.text.slice(0, 220),
          impact: 'Browser prevents the frontend from reading the cross-origin API response.',
          pageUrl: ce.pageUrl,
          recommendation: 'Configure Access-Control-Allow-Origin and preflight headers on the target API.',
        },
        {
          type: 'console_error',
          pageUrl: ce.pageUrl,
          summary: ce.text,
        },
      );
    }
  }

  const totalObserved = browser.networkEntries.length;
  return {
    findings,
    evidence,
    summary: {
      id: 'api_network',
      name: 'API & Network Analysis',
      description: `Observed ${totalObserved} browser network request(s), failed API calls, broken assets & CORS errors.`,
      status: 'completed',
      score: calcScore(findings),
      issuesCount: findings.length,
      limitations: [
        'Reflects requests triggered during initial page load without authenticated user interactions or form submissions.',
      ],
    },
  };
}

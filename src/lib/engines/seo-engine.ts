import type {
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

export function runSeoEngine(
  scanId: string,
  pages: CrawledPage[],
  robotsFound: boolean,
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
    const evId = `ev-seo-${c}`;
    evidence.push({ id: evId, scanId, category: 'seo', timestamp: now, ...ev });
    findings.push({
      id: `find-seo-${c}`,
      scanId,
      engine: 'seo',
      evidenceIds: [evId],
      detectedAt: now,
      ...item,
    });
  };

  const reachable = pages.filter((p) => p.robotsAllowed && p.statusCode > 0 && p.statusCode < 400);

  for (const page of reachable) {
    const pathLabel = new URL(page.finalUrl).pathname || '/';

    if (!page.canonical) {
      addFinding(
        {
          ruleId: 'SEO-MISSING-CANONICAL',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: `Missing canonical link tag on ${pathLabel}`,
          summary: `No <link rel="canonical"> was found on ${page.finalUrl}.`,
          impact: 'Duplicate URL parameters or trailing-slash variants may split search ranking signals.',
          pageUrl: page.finalUrl,
          recommendation: `Add <link rel="canonical" href="${page.finalUrl}" /> to the document <head>.`,
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'link[rel="canonical"] not present.',
        },
      );
    }

    if (page.h1s.length === 0) {
      addFinding(
        {
          ruleId: 'SEO-MISSING-H1',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: `Missing <h1> heading on ${pathLabel}`,
          summary: `No <h1> heading element was detected on ${page.finalUrl}.`,
          impact: 'Weakens primary topic signal for search engines and screen-reader landmarks.',
          pageUrl: page.finalUrl,
          recommendation: 'Include one clear <h1> heading describing the primary content of the page.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'Zero <h1> elements found.',
        },
      );
    }

    if (!page.viewport) {
      addFinding(
        {
          ruleId: 'SEO-MISSING-VIEWPORT',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Missing responsive viewport meta tag on ${pathLabel}`,
          summary: `No <meta name="viewport"> tag was found on ${page.finalUrl}.`,
          impact: 'Mobile browsers render the page zoomed out as a desktop layout, hurting mobile SEO.',
          pageUrl: page.finalUrl,
          recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1" />.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'meta[name="viewport"] missing.',
        },
      );
    }

    if (page.depth === 0 && (!page.ogTitle || !page.ogDescription)) {
      addFinding(
        {
          ruleId: 'SEO-INCOMPLETE-OPENGRAPH',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: 'Incomplete Open Graph social preview metadata',
          summary: `Homepage ${page.finalUrl} is missing ${!page.ogTitle ? 'og:title' : ''}${!page.ogTitle && !page.ogDescription ? ' and ' : ''}${!page.ogDescription ? 'og:description' : ''}.`,
          impact: 'Links shared on Slack, Discord, X, or LinkedIn may render generic or empty previews.',
          pageUrl: page.finalUrl,
          recommendation: 'Add <meta property="og:title" ... /> and <meta property="og:description" ... />.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: `og:title=${page.ogTitle ? 'present' : 'missing'}, og:description=${page.ogDescription ? 'present' : 'missing'}`,
        },
      );
    }
  }

  if (reachable.length > 0 && !robotsFound) {
    addFinding(
      {
        ruleId: 'SEO-MISSING-ROBOTS-TXT',
        severity: 'info',
        confidence: 'high',
        status: 'confirmed',
        title: 'No /robots.txt found on origin',
        summary: `Requesting /robots.txt returned a non-200 response or was unavailable.`,
        impact: 'Search crawlers have no explicit crawl directives or sitemap pointer.',
        pageUrl: reachable[0].finalUrl,
        recommendation: 'Add a /robots.txt file specifying crawl rules and your sitemap URL.',
      },
      {
        type: 'http_response',
        pageUrl: reachable[0].finalUrl,
        summary: '/robots.txt not found.',
      },
    );
  }

  return {
    findings,
    evidence,
    summary: {
      id: 'seo',
      name: 'SEO & Crawlability',
      description: 'Canonical URLs, H1 structure, viewport meta, Open Graph tags & robots.txt.',
      status: reachable.length > 0 ? 'completed' : 'not_assessed',
      score: reachable.length > 0 ? calcScore(findings) : null,
      issuesCount: findings.length,
      limitations: [],
    },
  };
}

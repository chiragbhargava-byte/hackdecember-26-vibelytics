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

export function runFrontendEngine(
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
    const evId = `ev-fe-${c}`;
    evidence.push({ id: evId, scanId, category: 'frontend', timestamp: now, ...ev });
    findings.push({
      id: `find-fe-${c}`,
      scanId,
      engine: 'frontend',
      evidenceIds: [evId],
      detectedAt: now,
      ...item,
    });
  };

  // 1. Broken crawled pages / internal links
  for (const page of pages) {
    if (!page.robotsAllowed) continue;
    if (page.statusCode >= 400) {
      addFinding(
        {
          ruleId: 'FE-HTTP-ERROR',
          severity: page.statusCode >= 500 ? 'high' : 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Page returned HTTP ${page.statusCode}: ${new URL(page.url).pathname || '/'}`,
          summary: `Requesting ${page.url} returned HTTP status ${page.statusCode}.`,
          impact: 'Visitors and search crawlers following this URL encounter an error page.',
          pageUrl: page.url,
          recommendation: 'Fix the server error or update internal links pointing to this URL.',
        },
        {
          type: 'broken_link',
          pageUrl: page.url,
          summary: `HTTP ${page.statusCode} on ${page.url}`,
          statusCode: page.statusCode,
        },
      );
      continue;
    }

    if (page.fetchError) continue;

    // 2. HTML structure checks (prefer Playwright rendered DOM when available)
    const dom = browser?.domInspections.find((d) => d.pageUrl === page.finalUrl || d.pageUrl === page.url);
    const title = dom?.renderedTitle || page.title;
    const metaDesc = dom?.metaDescription || page.metaDescription;

    if (!title) {
      addFinding(
        {
          ruleId: 'FE-MISSING-TITLE',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Missing <title> on ${new URL(page.finalUrl).pathname || '/'}`,
          summary: `The page at ${page.finalUrl} has an empty or missing HTML <title> tag.`,
          impact: 'Hurts browser tab usability, screen reader orientation, and search engine snippets.',
          pageUrl: page.finalUrl,
          recommendation: 'Add a unique, descriptive <title> element for this page.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'Rendered document.title is empty.',
        },
      );
    }

    if (!metaDesc) {
      addFinding(
        {
          ruleId: 'FE-MISSING-META-DESC',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: `Missing meta description on ${new URL(page.finalUrl).pathname || '/'}`,
          summary: `No <meta name="description"> tag was found on ${page.finalUrl}.`,
          impact: 'Search engines may generate less helpful previews for this page.',
          pageUrl: page.finalUrl,
          recommendation: 'Add a concise <meta name="description" content="..."> summarizing the page.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'meta[name="description"] missing or empty.',
        },
      );
    }

    const missingAltCount = dom
      ? dom.imagesMissingAlt.length
      : page.images.filter((i) => !i.hasAlt).length;
    if (missingAltCount > 0) {
      const sampleSrc = dom?.imagesMissingAlt[0]?.src ?? page.images.find((i) => !i.hasAlt)?.src ?? '';
      addFinding(
        {
          ruleId: 'FE-IMG-MISSING-ALT',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `${missingAltCount} image(s) missing alt attribute on ${new URL(page.finalUrl).pathname || '/'}`,
          summary: `Found ${missingAltCount} <img> element(s) without an alt attribute.`,
          impact: 'Screen reader users cannot perceive image content and broken images lack fallback text.',
          pageUrl: page.finalUrl,
          recommendation: 'Provide meaningful alt text for informative images or alt="" for decorative images.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: `${missingAltCount} image(s) missing alt attribute`,
          rawValue: sampleSrc,
        },
      );
    }

    const dupIds = dom?.duplicateIds.length ? dom.duplicateIds : page.duplicateIds;
    if (dupIds.length > 0) {
      addFinding(
        {
          ruleId: 'FE-DUPLICATE-IDS',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: `Duplicate DOM id attributes (${dupIds.slice(0, 3).join(', ')})`,
          summary: `Multiple elements share the same id on ${page.finalUrl}: ${dupIds.join(', ')}.`,
          impact: 'Breaks label associations, anchor links, and ARIA references.',
          pageUrl: page.finalUrl,
          recommendation: 'Ensure every id attribute is unique within a document.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: `Duplicate IDs: ${dupIds.join(', ')}`,
          rawValue: dupIds.join(', '),
        },
      );
    }

    const unlabeledInputs = dom
      ? dom.inputsMissingLabel.length
      : page.forms.reduce((acc, f) => acc + f.inputsMissingLabel, 0);
    if (unlabeledInputs > 0) {
      addFinding(
        {
          ruleId: 'FE-INPUT-MISSING-LABEL',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `${unlabeledInputs} form input(s) missing accessible label`,
          summary: `Detected ${unlabeledInputs} form field(s) on ${page.finalUrl} without a <label>, aria-label, or aria-labelledby.`,
          impact: 'Screen readers and assistive technologies cannot announce what the field expects.',
          pageUrl: page.finalUrl,
          recommendation: 'Associate each input with a <label htmlFor="..."> or explicit aria-label.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: `${unlabeledInputs} input(s) lacking accessible label`,
        },
      );
    }

    if (dom?.brokenImageSrcs.length) {
      addFinding(
        {
          ruleId: 'FE-BROKEN-IMAGES',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `${dom.brokenImageSrcs.length} broken image(s) failed to load`,
          summary: `Playwright observed ${dom.brokenImageSrcs.length} <img> element(s) with naturalWidth === 0 on ${page.finalUrl}.`,
          impact: 'Users see missing or broken image placeholders.',
          pageUrl: page.finalUrl,
          recommendation: 'Verify the image URLs, paths, and server responses.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: `Broken images: ${dom.brokenImageSrcs.join(', ')}`,
          rawValue: dom.brokenImageSrcs[0],
        },
      );
    }

    if (dom?.mobileHorizontalOverflow) {
      addFinding(
        {
          ruleId: 'FE-MOBILE-OVERFLOW',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Horizontal overflow detected on mobile viewport (390×844)`,
          summary: `On ${page.finalUrl}, document.documentElement.scrollWidth exceeds the 390px mobile viewport width.`,
          impact: 'Mobile visitors must scroll horizontally to read content or tap controls.',
          pageUrl: page.finalUrl,
          recommendation: 'Check fixed-width containers, large tables, or unwrapped code blocks and apply max-width: 100% / overflow-x handling.',
        },
        {
          type: 'dom_issue',
          pageUrl: page.finalUrl,
          summary: 'scrollWidth > innerWidth at 390×844',
        },
      );
    }
  }

  // 3. Browser console errors & uncaught JS exceptions
  if (browser?.available) {
    const seenConsole = new Set<string>();
    for (const entry of browser.consoleErrors) {
      const key = `${entry.pageUrl}|${entry.text}`;
      if (seenConsole.has(key)) continue;
      seenConsole.add(key);
      addFinding(
        {
          ruleId: 'FE-CONSOLE-ERROR',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Browser console error on ${new URL(entry.pageUrl).pathname || '/'}`,
          summary: entry.text.slice(0, 220),
          impact: 'Indicates runtime JavaScript errors, failed resources, or blocked browser operations.',
          pageUrl: entry.pageUrl,
          recommendation: 'Inspect the reported console message and fix the failing script, resource, or policy.',
        },
        {
          type: 'console_error',
          pageUrl: entry.pageUrl,
          summary: entry.text,
          rawValue: entry.location,
        },
      );
    }

    for (const pe of browser.pageErrors) {
      addFinding(
        {
          ruleId: 'FE-UNCAUGHT-EXCEPTION',
          severity: 'high',
          confidence: 'high',
          status: 'confirmed',
          title: `Uncaught JavaScript exception on ${new URL(pe.pageUrl).pathname || '/'}`,
          summary: pe.message.slice(0, 220),
          impact: 'Can break interactive controls, hydration, or page rendering for users.',
          pageUrl: pe.pageUrl,
          recommendation: 'Reproduce the exception in DevTools and add proper error handling or null checks.',
        },
        {
          type: 'page_error',
          pageUrl: pe.pageUrl,
          summary: pe.message,
        },
      );
    }
  }

  const limitations: string[] = [];
  if (!browser?.available) {
    limitations.push('Playwright browser inspection was unavailable; JS runtime errors and responsive overflow were not assessed.');
  }

  return {
    findings,
    evidence,
    summary: {
      id: 'frontend',
      name: 'Frontend & Accessibility',
      description: 'Broken links, missing assets, JS console errors, DOM accessibility, forms & responsive checks.',
      status: browser?.available ? 'completed' : 'partial',
      score: calcScore(findings),
      issuesCount: findings.length,
      limitations,
    },
  };
}

import type {
  BrowserInspectionResult,
  CrawledPage,
  CrawlMap,
} from '@/lib/types/website-scan';

export const SAMPLE_WEBSITE_URL = 'https://sample.vibelytics.dev';
export const SAMPLE_WEBSITE_ORIGIN = 'https://sample.vibelytics.dev';

export function isSampleWebsiteUrl(rawUrl: string): boolean {
  try {
    const candidate = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    return new URL(candidate).origin.toLowerCase() === SAMPLE_WEBSITE_ORIGIN;
  } catch {
    return false;
  }
}

export function getSampleWebsiteData(): {
  pages: CrawledPage[];
  crawlMap: CrawlMap;
  browser: BrowserInspectionResult;
  robotsFound: boolean;
} {
  const pages: CrawledPage[] = [
    {
      url: 'https://sample.vibelytics.dev/',
      finalUrl: 'https://sample.vibelytics.dev/',
      depth: 0,
      statusCode: 200,
      contentType: 'text/html; charset=utf-8',
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'x-powered-by': 'Next.js',
      },
      redirectChain: [],
      responseTimeMs: 420,
      sizeBytes: 18420,
      title: 'PulseBoard AI',
      metaDescription: '',
      canonical: null,
      viewport: 'width=device-width, initial-scale=1',
      ogTitle: null,
      ogDescription: null,
      h1s: ['Ship faster with PulseBoard'],
      images: [
        { src: 'https://sample.vibelytics.dev/hero.png', altText: '', hasAlt: false },
        { src: 'https://sample.vibelytics.dev/broken-preview.png', altText: 'Preview', hasAlt: true },
      ],
      forms: [
        {
          action: '/api/profile',
          method: 'POST',
          inputCount: 2,
          inputsMissingLabel: 1,
        },
      ],
      links: [
        {
          href: 'https://sample.vibelytics.dev/profile',
          text: 'Profile',
          isInternal: true,
          statusCode: 200,
        },
        {
          href: 'https://sample.vibelytics.dev/pricing',
          text: 'Pricing',
          isInternal: true,
          statusCode: 404,
        },
      ],
      scripts: ['https://sample.vibelytics.dev/_next/static/chunks/app.js'],
      stylesheets: ['https://sample.vibelytics.dev/_next/static/css/main.css'],
      hasMixedContent: true,
      robotsAllowed: true,
      duplicateIds: ['submit-btn'],
    },
    {
      url: 'https://sample.vibelytics.dev/profile',
      finalUrl: 'https://sample.vibelytics.dev/profile',
      depth: 1,
      statusCode: 200,
      contentType: 'text/html; charset=utf-8',
      headers: {
        'content-type': 'text/html; charset=utf-8',
      },
      redirectChain: [],
      responseTimeMs: 310,
      sizeBytes: 12100,
      title: '',
      metaDescription: '',
      canonical: null,
      viewport: null,
      ogTitle: null,
      ogDescription: null,
      h1s: [],
      images: [],
      forms: [
        {
          action: '/api/profile',
          method: 'POST',
          inputCount: 1,
          inputsMissingLabel: 1,
        },
      ],
      links: [],
      scripts: [],
      stylesheets: [],
      hasMixedContent: false,
      robotsAllowed: true,
      duplicateIds: [],
    },
  ];

  const crawlMap: CrawlMap = {
    startUrl: 'https://sample.vibelytics.dev/',
    origin: SAMPLE_WEBSITE_ORIGIN,
    robotsTxtFound: false,
    robotsDisallowedPaths: [],
    pagesDiscovered: 3,
    pagesCrawled: 2,
    pagesFailed: 1,
    edges: [
      { from: 'https://sample.vibelytics.dev/', to: 'https://sample.vibelytics.dev/profile', text: 'Profile' },
      { from: 'https://sample.vibelytics.dev/', to: 'https://sample.vibelytics.dev/pricing', text: 'Pricing' },
    ],
  };

  const browser: BrowserInspectionResult = {
    available: true,
    browserVersion: 'Chromium 136 (Sample Target)',
    pagesInspected: 2,
    consoleErrors: [
      {
        pageUrl: 'https://sample.vibelytics.dev/',
        type: 'error',
        text: "TypeError: Cannot read properties of undefined (reading 'plan')",
      },
    ],
    pageErrors: [
      {
        pageUrl: 'https://sample.vibelytics.dev/profile',
        message: 'Uncaught ReferenceError: analyticsTrack is not defined',
      },
    ],
    networkEntries: [
      {
        pageUrl: 'https://sample.vibelytics.dev/profile',
        requestUrl: 'https://sample.vibelytics.dev/api/profile',
        method: 'POST',
        resourceType: 'fetch',
        status: 404,
        contentType: 'application/json',
        isThirdParty: false,
        isApi: true,
        failed: true,
        failureText: 'HTTP 404 Not Found',
        durationMs: 145,
      },
      {
        pageUrl: 'https://sample.vibelytics.dev/',
        requestUrl: 'https://sample.vibelytics.dev/api/checkout',
        method: 'POST',
        resourceType: 'xhr',
        status: 500,
        contentType: 'application/json',
        isThirdParty: false,
        isApi: true,
        failed: true,
        failureText: 'HTTP 500 Internal Server Error',
        durationMs: 380,
      },
      {
        pageUrl: 'https://sample.vibelytics.dev/',
        requestUrl: 'https://sample.vibelytics.dev/broken-preview.png',
        method: 'GET',
        resourceType: 'image',
        status: 404,
        contentType: 'image/png',
        isThirdParty: false,
        isApi: false,
        failed: true,
        failureText: 'HTTP 404 Not Found',
        durationMs: 90,
      },
    ],
    performance: [
      {
        pageUrl: 'https://sample.vibelytics.dev/',
        ttfbMs: 420,
        domContentLoadedMs: 890,
        loadEventMs: 1850,
        fcpMs: 1150,
        lcpMs: 3200,
        cls: 0.18,
        transferSizeBytes: 640_000,
        resourceCount: 14,
      },
    ],
    domInspections: [
      {
        pageUrl: 'https://sample.vibelytics.dev/',
        renderedTitle: 'PulseBoard AI',
        metaDescription: '',
        imagesMissingAlt: [{ src: 'https://sample.vibelytics.dev/hero.png' }],
        inputsMissingLabel: [{ name: 'email', type: 'email', id: 'email-input' }],
        buttonsMissingName: 1,
        linksMissingName: 0,
        duplicateIds: ['submit-btn'],
        brokenImageSrcs: ['https://sample.vibelytics.dev/broken-preview.png'],
        desktopHorizontalOverflow: false,
        mobileHorizontalOverflow: true,
        jsRendered: true,
      },
    ],
    discoveredInternalLinks: ['https://sample.vibelytics.dev/profile'],
  };

  return { pages, crawlMap, browser, robotsFound: false };
}

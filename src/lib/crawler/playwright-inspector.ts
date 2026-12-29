import fs from 'fs';
import path from 'path';
import type { Browser } from 'playwright-core';
import { isBlockedIp, normalizePublicUrlSyntax } from '@/lib/security/url-guard';
import type {
  BrowserConsoleEntry,
  BrowserInspectionResult,
  BrowserNetworkEntry,
  PageDomInspection,
  PagePerformanceMetrics,
} from '@/lib/types/website-scan';

function findBrowserExecutable(): string | undefined {
  const candidates: string[] = [];

  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    candidates.push(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH);
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const entries = fs.readdirSync(pwDir).sort().reverse();
      for (const entry of entries) {
        if (entry.startsWith('chromium-')) {
          candidates.push(path.join(pwDir, entry, 'chrome-win64', 'chrome.exe'));
          candidates.push(path.join(pwDir, entry, 'chrome-win', 'chrome.exe'));
        }
        if (entry.startsWith('chromium_headless_shell-')) {
          candidates.push(
            path.join(pwDir, entry, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
          );
        }
      }
    }
  }

  // System browser fallbacks (Windows & Linux)
  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  );

  return candidates.find((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });
}

export interface PlaywrightInspectOptions {
  maxPages?: number;
  pageTimeoutMs?: number;
  onPageProgress?: (pageUrl: string, index: number, total: number) => void;
}

export async function inspectPagesWithPlaywright(
  urls: string[],
  origin: string,
  options: PlaywrightInspectOptions = {},
): Promise<BrowserInspectionResult> {
  const maxPages = Math.min(5, Math.max(1, options.maxPages ?? 4));
  const pageTimeoutMs = options.pageTimeoutMs ?? 12_000;
  const targetUrls = Array.from(new Set(urls)).slice(0, maxPages);

  const consoleErrors: BrowserConsoleEntry[] = [];
  const pageErrors: Array<{ pageUrl: string; message: string }> = [];
  const networkEntries: BrowserNetworkEntry[] = [];
  const performance: PagePerformanceMetrics[] = [];
  const domInspections: PageDomInspection[] = [];
  const discoveredInternalLinks = new Set<string>();

  const remoteEndpoint =
    process.env.PLAYWRIGHT_WS_ENDPOINT?.trim() ||
    process.env.BROWSER_WS_ENDPOINT?.trim() ||
    undefined;

  const executablePath = remoteEndpoint ? undefined : findBrowserExecutable();
  let launchExecutablePath = executablePath;
  let launchArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
  ];

  let sparticuzErr: string | undefined;
  if (!remoteEndpoint && !launchExecutablePath && process.platform === 'linux') {
    try {
      const sparticuz = await import('@sparticuz/chromium');
      const chromiumPkg = sparticuz.default ?? sparticuz;
      launchExecutablePath = await chromiumPkg.executablePath();
      launchArgs = [...chromiumPkg.args, '--no-sandbox', '--disable-setuid-sandbox'];
    } catch (err) {
      sparticuzErr = err instanceof Error ? err.message : String(err);
    }
  }

  if (!remoteEndpoint && !launchExecutablePath) {
    return {
      available: false,
      error: sparticuzErr
        ? `Chromium launch setup failed: ${sparticuzErr}`
        : 'No remote Chromium endpoint (PLAYWRIGHT_WS_ENDPOINT) or local Chromium executable found for browser inspection.',
      pagesInspected: 0,
      consoleErrors,
      pageErrors,
      networkEntries,
      performance,
      domInspections,
      discoveredInternalLinks: [],
    };
  }

  let browser: Browser | null = null;
  try {
    const { chromium } = await import('playwright-core');
    if (remoteEndpoint) {
      browser = /^https?:\/\//i.test(remoteEndpoint)
        ? await chromium.connectOverCDP(remoteEndpoint, { timeout: 10_000 })
        : await chromium.connect(remoteEndpoint, { timeout: 10_000 });
    } else {
      browser = await chromium.launch({
        executablePath: launchExecutablePath,
        headless: true,
        args: launchArgs,
      });
    }

    const browserVersion = browser.version();
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: 'VibelyticsBot/1.0 (+https://vibelytics.dev)',
      ignoreHTTPSErrors: false,
      permissions: [],
    });

    // SSRF route protection inside browser context
    await context.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
        return route.continue();
      }
      const syntax = normalizePublicUrlSyntax(reqUrl);
      if (!syntax.ok) {
        return route.abort('blockedbyclient');
      }
      const host = syntax.url.hostname.toLowerCase();
      if (
        (host.match(/^\d+\.\d+\.\d+\.\d+$/) || host.includes(':')) &&
        isBlockedIp(host)
      ) {
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });

    let pagesInspected = 0;

    for (let i = 0; i < targetUrls.length; i++) {
      const url = targetUrls[i];
      options.onPageProgress?.(url, i + 1, targetUrls.length);
      const page = await context.newPage();
      const requestStartTimes = new Map<string, number>();

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const loc = msg.location();
          consoleErrors.push({
            pageUrl: url,
            type: 'error',
            text: msg.text().slice(0, 500),
            location: loc?.url ? `${loc.url}:${loc.lineNumber ?? 0}` : undefined,
          });
        }
      });

      page.on('pageerror', (err) => {
        pageErrors.push({
          pageUrl: url,
          message: err.message.slice(0, 500),
        });
      });

      page.on('request', (req) => {
        requestStartTimes.set(req.url() + '|' + req.method(), Date.now());
      });

      page.on('requestfailed', (req) => {
        const reqUrl = req.url();
        const resourceType = req.resourceType();
        let isThirdParty = false;
        try {
          isThirdParty = new URL(reqUrl).origin !== origin;
        } catch {
          isThirdParty = false;
        }
        const isApi = resourceType === 'xhr' || resourceType === 'fetch' || /\/api\//i.test(reqUrl);
        const key = reqUrl + '|' + req.method();
        const start = requestStartTimes.get(key);
        networkEntries.push({
          pageUrl: url,
          requestUrl: reqUrl,
          method: req.method(),
          status: null,
          contentType: '',
          resourceType,
          durationMs: start ? Date.now() - start : null,
          failed: true,
          failureText: req.failure()?.errorText ?? 'Request failed',
          isThirdParty,
          isApi,
        });
      });

      page.on('response', (res) => {
        const req = res.request();
        const reqUrl = res.url();
        const resourceType = req.resourceType();
        let isThirdParty = false;
        try {
          isThirdParty = new URL(reqUrl).origin !== origin;
        } catch {
          isThirdParty = false;
        }
        const isApi = resourceType === 'xhr' || resourceType === 'fetch' || /\/api\//i.test(reqUrl);
        const status = res.status();
        const key = reqUrl + '|' + req.method();
        const start = requestStartTimes.get(key);
        if (networkEntries.length < 300) {
          networkEntries.push({
            pageUrl: url,
            requestUrl: reqUrl,
            method: req.method(),
            status,
            contentType: res.headers()['content-type'] ?? '',
            resourceType,
            durationMs: start ? Date.now() - start : null,
            failed: status >= 400,
            isThirdParty,
            isApi,
          });
        }
      });

      try {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(url, { waitUntil: 'load', timeout: pageTimeoutMs });
        // Give SPA frameworks a brief settle window for async hydration/fetches
        await page.waitForTimeout(700);
        pagesInspected++;

        // Collect real browser performance metrics (null if unavailable)
        const perf = await page.evaluate(async () => {
          const perfApi = window.performance;
          const nav = perfApi.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
          const paints = perfApi.getEntriesByType('paint');
          const fcpEntry = paints.find((p) => p.name === 'first-contentful-paint');
          const resources = perfApi.getEntriesByType('resource') as PerformanceResourceTiming[];

          let lcpMs: number | null = null;
          try {
            const lcpEntries = perfApi.getEntriesByType('largest-contentful-paint');
            if (lcpEntries.length > 0) {
              lcpMs = Math.round(lcpEntries[lcpEntries.length - 1].startTime);
            }
          } catch {
            lcpMs = null;
          }

          let cls: number | null = null;
          try {
            const layoutShifts = perfApi.getEntriesByType('layout-shift') as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>;
            if (layoutShifts.length > 0) {
              let sum = 0;
              for (const s of layoutShifts) {
                if (!s.hadRecentInput && typeof s.value === 'number') sum += s.value;
              }
              cls = Math.round(sum * 1000) / 1000;
            }
          } catch {
            cls = null;
          }

          return {
            ttfbMs: nav && nav.responseStart > 0 ? Math.round(nav.responseStart) : null,
            domContentLoadedMs: nav && nav.domContentLoadedEventEnd > 0 ? Math.round(nav.domContentLoadedEventEnd) : null,
            loadEventMs: nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : null,
            fcpMs: fcpEntry ? Math.round(fcpEntry.startTime) : null,
            lcpMs,
            cls,
            transferSizeBytes:
              nav && typeof nav.transferSize === 'number'
                ? nav.transferSize + resources.reduce((acc, r) => acc + (r.transferSize || 0), 0)
                : null,
            resourceCount: resources.length,
          };
        });

        performance.push({ pageUrl: url, ...perf });

        // Desktop DOM inspection
        const dom = await page.evaluate((baseOrigin) => {
          const renderedTitle = document.title.trim();
          const metaDescEl = document.querySelector('meta[name="description"]');
          const metaDescription = (metaDescEl?.getAttribute('content') ?? '').trim();

          const imagesMissingAlt: Array<{ src: string }> = [];
          const brokenImageSrcs: string[] = [];
          document.querySelectorAll('img').forEach((img) => {
            if (!img.hasAttribute('alt')) {
              imagesMissingAlt.push({ src: img.currentSrc || img.getAttribute('src') || '' });
            }
            if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
              brokenImageSrcs.push(img.currentSrc || img.getAttribute('src') || '');
            }
          });

          const inputsMissingLabel: Array<{ name: string; type: string; id: string }> = [];
          document.querySelectorAll('input, select, textarea').forEach((el) => {
            const type = (el.getAttribute('type') ?? 'text').toLowerCase();
            if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;
            const id = el.getAttribute('id') ?? '';
            const hasAria = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'));
            const hasWrap = Boolean(el.closest('label'));
            const hasFor = Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`));
            if (!hasAria && !hasWrap && !hasFor) {
              inputsMissingLabel.push({ name: el.getAttribute('name') ?? '', type, id });
            }
          });

          let buttonsMissingName = 0;
          document.querySelectorAll('button').forEach((btn) => {
            const label = (btn.textContent ?? '').trim() || btn.getAttribute('aria-label') || btn.getAttribute('title');
            if (!label) buttonsMissingName++;
          });

          let linksMissingName = 0;
          const internalLinks: string[] = [];
          document.querySelectorAll('a[href]').forEach((a) => {
            const text = (a.textContent ?? '').trim() || a.getAttribute('aria-label') || a.querySelector('img[alt]')?.getAttribute('alt');
            if (!text) linksMissingName++;
            try {
              const abs = new URL(a.getAttribute('href') ?? '', window.location.href);
              if (abs.origin === baseOrigin && (abs.protocol === 'http:' || abs.protocol === 'https:')) {
                abs.hash = '';
                internalLinks.push(abs.toString());
              }
            } catch {
              // ignore
            }
          });

          const idCounts = new Map<string, number>();
          document.querySelectorAll('[id]').forEach((el) => {
            const id = el.getAttribute('id')?.trim();
            if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
          });
          const duplicateIds = Array.from(idCounts.entries())
            .filter(([, c]) => c > 1)
            .map(([id]) => id)
            .slice(0, 20);

          const desktopHorizontalOverflow =
            document.documentElement.scrollWidth > window.innerWidth + 2;

          return {
            renderedTitle,
            metaDescription,
            imagesMissingAlt: imagesMissingAlt.slice(0, 20),
            inputsMissingLabel: inputsMissingLabel.slice(0, 20),
            buttonsMissingName,
            linksMissingName,
            duplicateIds,
            brokenImageSrcs: brokenImageSrcs.slice(0, 20),
            desktopHorizontalOverflow,
            internalLinks: Array.from(new Set(internalLinks)).slice(0, 40),
          };
        }, origin);

        for (const l of dom.internalLinks) discoveredInternalLinks.add(l);

        // Mobile viewport overflow check (390x844)
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(150);
        const mobileHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2,
        );

        domInspections.push({
          pageUrl: url,
          renderedTitle: dom.renderedTitle,
          metaDescription: dom.metaDescription,
          imagesMissingAlt: dom.imagesMissingAlt,
          inputsMissingLabel: dom.inputsMissingLabel,
          buttonsMissingName: dom.buttonsMissingName,
          linksMissingName: dom.linksMissingName,
          duplicateIds: dom.duplicateIds,
          brokenImageSrcs: dom.brokenImageSrcs,
          desktopHorizontalOverflow: dom.desktopHorizontalOverflow,
          mobileHorizontalOverflow,
          jsRendered: true,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Browser navigation error';
        pageErrors.push({ pageUrl: url, message: `Navigation error: ${msg.slice(0, 300)}` });
      } finally {
        await page.close().catch(() => {});
      }
    }

    await context.close();

    return {
      available: true,
      browserVersion,
      pagesInspected,
      consoleErrors,
      pageErrors,
      networkEntries,
      performance,
      domInspections,
      discoveredInternalLinks: Array.from(discoveredInternalLinks),
    };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : 'Failed to launch Playwright Chromium.',
      pagesInspected: 0,
      consoleErrors,
      pageErrors,
      networkEntries,
      performance,
      domInspections,
      discoveredInternalLinks: [],
    };
  } finally {
    await browser?.close().catch(() => {});
  }
}

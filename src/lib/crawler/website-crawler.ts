import * as cheerio from 'cheerio';
import { validatePublicUrl } from '@/lib/security/url-guard';
import { fetchRobotsTxt, type RobotsResult } from '@/lib/crawler/robots';
import type {
  CrawledForm,
  CrawledImage,
  CrawledLink,
  CrawledPage,
  CrawlMap,
  CrawlMapEdge,
  RedirectHop,
} from '@/lib/types/website-scan';

export const CRAWLER_DEFAULTS = {
  maxPages: 12,
  maxDepth: 3,
  requestTimeoutMs: 20_000,
  maxResponseBytes: 2_000_000,
  maxRedirects: 5,
  overallTimeoutMs: 60_000,
  rateLimitMs: 150,
} as const;

export interface CrawlOptions {
  maxPages?: number;
  maxDepth?: number;
  requestTimeoutMs?: number;
  maxResponseBytes?: number;
  overallTimeoutMs?: number;
  seedUrls?: string[];
  onProgress?: (info: { crawled: number; discovered: number; currentUrl: string }) => void;
}

const SKIP_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp', '.avif',
  '.pdf', '.zip', '.tar', '.gz', '.rar', '.7z', '.doc', '.docx', '.xls', '.xlsx',
  '.ppt', '.pptx', '.mp4', '.mp3', '.wav', '.webm', '.ogg', '.woff', '.woff2',
  '.ttf', '.eot', '.otf', '.css', '.js', '.mjs', '.json', '.xml', '.rss', '.atom',
  '.csv', '.txt', '.exe', '.dmg', '.apk',
]);

export function normalizeCrawlUrl(raw: string, baseUrl: string): string | null {
  try {
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('tel:') ||
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('data:')
    ) {
      return null;
    }
    const u = new URL(trimmed, baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    // Strip common tracking query params to avoid infinite traps
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'];
    for (const p of trackingParams) u.searchParams.delete(p);
    // Avoid huge query parameter combinations
    if (Array.from(u.searchParams.keys()).length > 4) return null;

    const lowerPath = u.pathname.toLowerCase();
    const lastDot = lowerPath.lastIndexOf('.');
    if (lastDot !== -1) {
      const ext = lowerPath.slice(lastDot);
      if (SKIP_EXTENSIONS.has(ext)) return null;
    }

    if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.toString();
  } catch {
    return null;
  }
}

async function readBoundedText(res: Response, maxBytes: number): Promise<{ text: string; sizeBytes: number; truncated: boolean }> {
  const reader = res.body?.getReader();
  if (!reader) {
    const t = await res.text();
    const size = Buffer.byteLength(t, 'utf8');
    return { text: size > maxBytes ? t.slice(0, maxBytes) : t, sizeBytes: size, truncated: size > maxBytes };
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        const remain = maxBytes - (total - value.byteLength);
        if (remain > 0) chunks.push(value.subarray(0, remain));
        truncated = true;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
    }
  }

  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return { text: merged.toString('utf8'), sizeBytes: total, truncated };
}

export async function safeHttpFetch(
  initialUrl: string,
  timeoutMs: number,
  maxBytes: number,
): Promise<{
  finalUrl: string;
  statusCode: number;
  headers: Record<string, string>;
  contentType: string;
  body: string;
  sizeBytes: number;
  responseTimeMs: number;
  redirectChain: RedirectHop[];
}> {
  const started = Date.now();
  let currentUrl = initialUrl;
  const redirectChain: RedirectHop[] = [];

  for (let hop = 0; hop <= CRAWLER_DEFAULTS.maxRedirects; hop++) {
    const guard = await validatePublicUrl(currentUrl);
    if (!guard.ok) {
      throw new Error(guard.error);
    }

    let res: Response | undefined;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        res = await fetch(guard.normalizedUrl, {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': 'VibelyticsBot/1.0 (+https://vibelytics.dev)',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: controller.signal,
        });
        break;
      } catch (err) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 500));
        }
      } finally {
        clearTimeout(timer);
      }
    }

    if (!res) {
      const cause =
        lastErr && typeof lastErr === 'object' && 'cause' in lastErr
          ? (lastErr as { cause?: { code?: string; message?: string } }).cause
          : undefined;
      const baseMsg = lastErr instanceof Error ? lastErr.message : 'Network fetch failed';
      const detail = cause?.code || cause?.message;
      throw new Error(detail ? `${baseMsg} (${detail})` : baseMsg);
    }

    const isRedirect = res.status >= 300 && res.status < 400;
    const location = res.headers.get('location');
    if (isRedirect && location) {
      if (hop === CRAWLER_DEFAULTS.maxRedirects) {
        throw new Error(`Too many redirects (exceeded ${CRAWLER_DEFAULTS.maxRedirects}).`);
      }
      const nextUrl = new URL(location, guard.normalizedUrl).toString();
      redirectChain.push({ fromUrl: guard.normalizedUrl, toUrl: nextUrl, statusCode: res.status });
      currentUrl = nextUrl;
      continue;
    }

    const headers: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const contentType = headers['content-type'] ?? '';
    const isText = /text|html|xml|json|javascript/i.test(contentType) || !contentType;
    const bodyData = isText
      ? await readBoundedText(res, maxBytes)
      : { text: '', sizeBytes: Number(headers['content-length'] ?? 0), truncated: false };

    return {
      finalUrl: guard.normalizedUrl,
      statusCode: res.status,
      headers,
      contentType,
      body: bodyData.text,
      sizeBytes: bodyData.sizeBytes,
      responseTimeMs: Math.max(1, Date.now() - started),
      redirectChain,
    };
  }

  throw new Error('Redirect loop detected.');
}

function parseHtmlPage(
  html: string,
  pageUrl: string,
  origin: string,
): {
  title: string;
  metaDescription: string;
  canonical: string | null;
  viewport: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  h1s: string[];
  scripts: string[];
  stylesheets: string[];
  images: CrawledImage[];
  links: CrawledLink[];
  forms: CrawledForm[];
  duplicateIds: string[];
  hasMixedContent: boolean;
} {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim();
  const metaDescription = ($('meta[name="description"]').attr('content') ?? '').trim();
  const canonicalRaw = $('link[rel="canonical"]').attr('href');
  const canonical = canonicalRaw ? new URL(canonicalRaw, pageUrl).toString() : null;
  const viewport = ($('meta[name="viewport"]').attr('content') ?? '').trim() || null;
  const ogTitle = ($('meta[property="og:title"]').attr('content') ?? '').trim() || null;
  const ogDescription = ($('meta[property="og:description"]').attr('content') ?? '').trim() || null;

  const h1s: string[] = [];
  $('h1').each((_, el) => {
    const t = $(el).text().trim();
    if (t) h1s.push(t.slice(0, 140));
  });

  const isHttpsPage = pageUrl.startsWith('https://');
  let hasMixedContent = false;

  const scripts: string[] = [];
  $('script[src]').each((_, el) => {
    const src = $(el).attr('src');
    if (!src) return;
    try {
      const abs = new URL(src, pageUrl).toString();
      scripts.push(abs);
      if (isHttpsPage && abs.startsWith('http://')) hasMixedContent = true;
    } catch {
      // Ignore malformed src
    }
  });

  const stylesheets: string[] = [];
  $('link[rel="stylesheet"][href]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    try {
      const abs = new URL(href, pageUrl).toString();
      stylesheets.push(abs);
      if (isHttpsPage && abs.startsWith('http://')) hasMixedContent = true;
    } catch {
      // Ignore malformed href
    }
  });

  const images: CrawledImage[] = [];
  $('img').each((_, el) => {
    const rawSrc = $(el).attr('src') ?? '';
    const altAttr = $(el).attr('alt');
    let absSrc = rawSrc;
    try {
      if (rawSrc && !rawSrc.startsWith('data:')) {
        absSrc = new URL(rawSrc, pageUrl).toString();
        if (isHttpsPage && absSrc.startsWith('http://')) hasMixedContent = true;
      }
    } catch {
      // keep raw
    }
    images.push({
      src: absSrc,
      hasAlt: typeof altAttr === 'string',
      altText: (altAttr ?? '').trim(),
    });
  });

  const links: CrawledLink[] = [];
  const seenHref = new Set<string>();
  $('a[href]').each((_, el) => {
    const rawHref = $(el).attr('href') ?? '';
    const normalized = normalizeCrawlUrl(rawHref, pageUrl);
    if (!normalized || seenHref.has(normalized)) return;
    seenHref.add(normalized);
    const isInternal = new URL(normalized).origin === origin;
    links.push({
      href: normalized,
      text: $(el).text().trim().replace(/\s+/g, ' ').slice(0, 80),
      isInternal,
    });
  });

  const forms: CrawledForm[] = [];
  $('form').each((_, el) => {
    const $form = $(el);
    const action = $form.attr('action') ?? pageUrl;
    const method = ($form.attr('method') ?? 'GET').toUpperCase();
    let inputCount = 0;
    let inputsMissingLabel = 0;
    $form.find('input, select, textarea').each((__, inputEl) => {
      const $inp = $(inputEl);
      const type = ($inp.attr('type') ?? 'text').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;
      inputCount++;
      const id = $inp.attr('id');
      const ariaLabel = $inp.attr('aria-label') || $inp.attr('aria-labelledby');
      const hasWrappingLabel = $inp.closest('label').length > 0;
      const hasForLabel = Boolean(id && $(`label[for="${id.replace(/"/g, '\\"')}"]`).length > 0);
      if (!ariaLabel && !hasWrappingLabel && !hasForLabel) {
        inputsMissingLabel++;
      }
    });
    forms.push({ action, method, inputCount, inputsMissingLabel });
  });

  const idCounts = new Map<string, number>();
  $('[id]').each((_, el) => {
    const id = $(el).attr('id')?.trim();
    if (!id) return;
    idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  });
  const duplicateIds = Array.from(idCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([id]) => id)
    .slice(0, 20);

  return {
    title,
    metaDescription,
    canonical,
    viewport,
    ogTitle,
    ogDescription,
    h1s,
    scripts,
    stylesheets,
    images,
    links,
    forms,
    duplicateIds,
    hasMixedContent,
  };
}

export async function crawlWebsite(
  startUrl: string,
  options: CrawlOptions = {},
): Promise<{
  origin: string;
  finalStartUrl: string;
  pages: CrawledPage[];
  crawlMap: CrawlMap;
  robots: RobotsResult;
}> {
  const maxPages = Math.min(20, Math.max(1, options.maxPages ?? CRAWLER_DEFAULTS.maxPages));
  const maxDepth = Math.min(3, Math.max(0, options.maxDepth ?? CRAWLER_DEFAULTS.maxDepth));
  const requestTimeoutMs = options.requestTimeoutMs ?? CRAWLER_DEFAULTS.requestTimeoutMs;
  const maxResponseBytes = options.maxResponseBytes ?? CRAWLER_DEFAULTS.maxResponseBytes;
  const overallTimeoutMs = options.overallTimeoutMs ?? CRAWLER_DEFAULTS.overallTimeoutMs;

  const deadline = Date.now() + overallTimeoutMs;
  const startGuard = await validatePublicUrl(startUrl);
  if (!startGuard.ok) {
    throw new Error(startGuard.error);
  }

  // Fetch homepage first to determine canonical final origin (handles http->https and apex->www redirects)
  const homeResp = await safeHttpFetch(startGuard.normalizedUrl, requestTimeoutMs, maxResponseBytes);
  const finalOrigin = new URL(homeResp.finalUrl).origin;
  const robots = await fetchRobotsTxt(finalOrigin);

  const visited = new Set<string>();
  const queued = new Set<string>([homeResp.finalUrl]);
  const queue: Array<{ url: string; depth: number; prefetched?: typeof homeResp }> = [
    { url: homeResp.finalUrl, depth: 0, prefetched: homeResp },
  ];

  if (options.seedUrls) {
    for (const s of options.seedUrls) {
      const norm = normalizeCrawlUrl(s, homeResp.finalUrl);
      if (norm && new URL(norm).origin === finalOrigin && !queued.has(norm)) {
        queued.add(norm);
        queue.push({ url: norm, depth: 1 });
      }
    }
  }

  const pages: CrawledPage[] = [];
  const edges: CrawlMapEdge[] = [];
  let pagesFailed = 0;

  while (queue.length > 0 && pages.length < maxPages && Date.now() < deadline) {
    const item = queue.shift()!;
    if (visited.has(item.url)) continue;
    visited.add(item.url);

    const pathname = new URL(item.url).pathname;
    if (item.depth > 0 && !robots.isAllowed(pathname)) {
      pages.push({
        url: item.url,
        finalUrl: item.url,
        depth: item.depth,
        statusCode: 0,
        contentType: '',
        responseTimeMs: 0,
        sizeBytes: 0,
        redirectChain: [],
        headers: {},
        title: '',
        metaDescription: '',
        canonical: null,
        viewport: null,
        ogTitle: null,
        ogDescription: null,
        h1s: [],
        scripts: [],
        stylesheets: [],
        images: [],
        links: [],
        forms: [],
        duplicateIds: [],
        hasMixedContent: false,
        robotsAllowed: false,
        fetchError: 'Blocked by robots.txt',
      });
      continue;
    }

    options.onProgress?.({
      crawled: pages.length,
      discovered: visited.size + queue.length,
      currentUrl: item.url,
    });

    try {
      if (item.depth > 0) {
        await new Promise((r) => setTimeout(r, CRAWLER_DEFAULTS.rateLimitMs));
      }
      const resp = item.prefetched ?? (await safeHttpFetch(item.url, requestTimeoutMs, maxResponseBytes));
      visited.add(resp.finalUrl);

      const isHtml = /html|xhtml/i.test(resp.contentType) || resp.body.trimStart().startsWith('<');
      const parsed = isHtml
        ? parseHtmlPage(resp.body, resp.finalUrl, finalOrigin)
        : {
            title: '',
            metaDescription: '',
            canonical: null,
            viewport: null,
            ogTitle: null,
            ogDescription: null,
            h1s: [],
            scripts: [],
            stylesheets: [],
            images: [],
            links: [],
            forms: [],
            duplicateIds: [],
            hasMixedContent: false,
          };

      if (resp.statusCode >= 400) pagesFailed++;

      const page: CrawledPage = {
        url: item.url,
        finalUrl: resp.finalUrl,
        depth: item.depth,
        statusCode: resp.statusCode,
        contentType: resp.contentType,
        responseTimeMs: resp.responseTimeMs,
        sizeBytes: resp.sizeBytes,
        redirectChain: resp.redirectChain,
        headers: resp.headers,
        title: parsed.title,
        metaDescription: parsed.metaDescription,
        canonical: parsed.canonical,
        viewport: parsed.viewport,
        ogTitle: parsed.ogTitle,
        ogDescription: parsed.ogDescription,
        h1s: parsed.h1s,
        scripts: parsed.scripts,
        stylesheets: parsed.stylesheets,
        images: parsed.images,
        links: parsed.links,
        forms: parsed.forms,
        duplicateIds: parsed.duplicateIds,
        hasMixedContent: parsed.hasMixedContent,
        robotsAllowed: true,
        htmlSnippet: isHtml ? resp.body.slice(0, 8000) : undefined,
      };
      pages.push(page);

      if (item.depth < maxDepth && resp.statusCode < 400) {
        for (const link of parsed.links) {
          if (!link.isInternal) continue;
          edges.push({ from: resp.finalUrl, to: link.href, text: link.text });
          if (!visited.has(link.href) && !queued.has(link.href) && queued.size < maxPages * 3) {
            queued.add(link.href);
            queue.push({ url: link.href, depth: item.depth + 1 });
          }
        }
      }
    } catch (err) {
      pagesFailed++;
      const message = err instanceof Error ? err.message : 'Request failed';
      pages.push({
        url: item.url,
        finalUrl: item.url,
        depth: item.depth,
        statusCode: 0,
        contentType: '',
        responseTimeMs: 0,
        sizeBytes: 0,
        redirectChain: [],
        headers: {},
        title: '',
        metaDescription: '',
        canonical: null,
        viewport: null,
        ogTitle: null,
        ogDescription: null,
        h1s: [],
        scripts: [],
        stylesheets: [],
        images: [],
        links: [],
        forms: [],
        duplicateIds: [],
        hasMixedContent: false,
        robotsAllowed: true,
        fetchError: message,
      });
    }
  }

  // Cross-fill status codes on internal links for broken-link detection
  const statusByUrl = new Map<string, number>();
  for (const p of pages) {
    if (p.statusCode > 0) {
      statusByUrl.set(p.url, p.statusCode);
      statusByUrl.set(p.finalUrl, p.statusCode);
    }
  }
  for (const p of pages) {
    for (const l of p.links) {
      if (l.isInternal && statusByUrl.has(l.href)) {
        l.statusCode = statusByUrl.get(l.href);
      }
    }
  }

  return {
    origin: finalOrigin,
    finalStartUrl: homeResp.finalUrl,
    pages,
    robots,
    crawlMap: {
      origin: finalOrigin,
      startUrl: homeResp.finalUrl,
      robotsTxtFound: robots.found,
      robotsDisallowedPaths: robots.disallowedPaths,
      pagesDiscovered: visited.size + queue.length,
      pagesCrawled: pages.length,
      pagesFailed,
      edges: edges.slice(0, 120),
    },
  };
}

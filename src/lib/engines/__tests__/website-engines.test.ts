import { describe, it, expect } from 'vitest';
import { runFrontendEngine } from '@/lib/engines/frontend-engine';
import { runSecurityEngine } from '@/lib/engines/security-engine';
import { runPerformanceEngine } from '@/lib/engines/performance-engine';
import { runApiNetworkEngine } from '@/lib/engines/api-network-engine';
import { runSeoEngine } from '@/lib/engines/seo-engine';
import type { CrawledPage } from '@/lib/types/website-scan';

function makePage(overrides: Partial<CrawledPage> = {}): CrawledPage {
  return {
    url: 'https://clean-site.example/',
    finalUrl: 'https://clean-site.example/',
    depth: 0,
    statusCode: 200,
    contentType: 'text/html',
    responseTimeMs: 120,
    sizeBytes: 4000,
    redirectChain: [],
    headers: {
      'content-security-policy': "default-src 'self'",
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'DENY',
    },
    title: 'Clean Site',
    metaDescription: 'A clean test page.',
    canonical: 'https://clean-site.example/',
    viewport: 'width=device-width, initial-scale=1',
    ogTitle: 'Clean Site',
    ogDescription: 'A clean test page.',
    h1s: ['Hello'],
    scripts: [],
    stylesheets: [],
    images: [],
    links: [],
    forms: [],
    duplicateIds: [],
    hasMixedContent: false,
    robotsAllowed: true,
    ...overrides,
  };
}

describe('website analysis engines', () => {
  it('produces zero fabricated findings for a clean HTTPS page', () => {
    const page = makePage();
    expect(runFrontendEngine('s1', [page]).findings).toHaveLength(0);
    expect(runSecurityEngine('s1', [page]).findings).toHaveLength(0);
    expect(runPerformanceEngine('s1', [page]).findings).toHaveLength(0);
    expect(runSeoEngine('s1', [page], true).findings).toHaveLength(0);
    expect(runApiNetworkEngine('s1', undefined).summary.status).toBe('not_assessed');
  });

  it('detects real missing headers, missing alt, duplicate IDs, and broken links', () => {
    const page = makePage({
      url: 'https://bad-site.example/',
      finalUrl: 'https://bad-site.example/',
      headers: {},
      title: '',
      metaDescription: '',
      images: [{ src: 'https://bad-site.example/a.png', hasAlt: false, altText: '' }],
      duplicateIds: ['hero'],
      hasMixedContent: true,
    });
    const brokenPage = makePage({
      url: 'https://bad-site.example/missing',
      finalUrl: 'https://bad-site.example/missing',
      depth: 1,
      statusCode: 404,
    });

    const fe = runFrontendEngine('s2', [page, brokenPage]);
    const sec = runSecurityEngine('s2', [page, brokenPage]);

    expect(fe.findings.some((f) => f.ruleId === 'FE-HTTP-ERROR')).toBe(true);
    expect(fe.findings.some((f) => f.ruleId === 'FE-MISSING-TITLE')).toBe(true);
    expect(fe.findings.some((f) => f.ruleId === 'FE-IMG-MISSING-ALT')).toBe(true);
    expect(fe.findings.some((f) => f.ruleId === 'FE-DUPLICATE-IDS')).toBe(true);

    expect(sec.findings.some((f) => f.ruleId === 'SEC-MISSING-CSP')).toBe(true);
    expect(sec.findings.some((f) => f.ruleId === 'SEC-MISSING-HSTS')).toBe(true);
    expect(sec.findings.some((f) => f.ruleId === 'SEC-MIXED-CONTENT')).toBe(true);

    // Every finding must reference valid evidence IDs
    const allEv = new Set([...fe.evidence, ...sec.evidence].map((e) => e.id));
    for (const f of [...fe.findings, ...sec.findings]) {
      expect(f.evidenceIds.length).toBeGreaterThan(0);
      expect(f.evidenceIds.every((id) => allEv.has(id))).toBe(true);
    }
  });
});

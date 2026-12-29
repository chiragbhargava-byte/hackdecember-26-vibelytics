import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { buildSafeZipFilename, buildScanReportZip } from '@/lib/reporting/zip-export';
import type { WebsiteScanRecord } from '@/lib/types/website-scan';

const sampleScan: WebsiteScanRecord = {
  id: '12345678-abcd-ef01-2345-6789abcdef01',
  targetUrl: 'https://example.com/',
  finalUrl: 'https://example.com/',
  hostname: 'example.com',
  status: 'completed',
  stage: 'completed',
  progressPercent: 100,
  stageMessage: 'Done',
  stageLog: [],
  healthScore: 94,
  pagesDiscovered: 1,
  pagesCrawled: 1,
  pagesInspectedInBrowser: 1,
  pages: [
    {
      url: 'https://example.com/',
      finalUrl: 'https://example.com/',
      depth: 0,
      statusCode: 200,
      contentType: 'text/html',
      responseTimeMs: 120,
      sizeBytes: 1256,
      redirectChain: [],
      headers: {},
      title: 'Example Domain',
      metaDescription: '',
      canonical: null,
      viewport: 'width=device-width, initial-scale=1',
      ogTitle: null,
      ogDescription: null,
      h1s: ['Example Domain'],
      scripts: [],
      stylesheets: [],
      images: [],
      links: [],
      forms: [],
      duplicateIds: [],
      hasMixedContent: false,
      robotsAllowed: true,
    },
  ],
  engines: [],
  findings: [
    {
      id: 'find-1',
      scanId: '12345678-abcd-ef01-2345-6789abcdef01',
      engine: 'security',
      ruleId: 'SEC-MISSING-CSP',
      severity: 'medium',
      confidence: 'high',
      status: 'confirmed',
      title: 'Missing Content-Security-Policy (CSP) header',
      summary: 'No CSP header observed.',
      impact: 'Weakens XSS defense.',
      pageUrl: 'https://example.com/',
      evidenceIds: ['ev-1'],
      recommendation: 'Add a CSP header.',
      detectedAt: '2026-12-29T00:00:00.000Z',
    },
  ],
  evidence: [
    {
      id: 'ev-1',
      scanId: '12345678-abcd-ef01-2345-6789abcdef01',
      category: 'security',
      type: 'security_header',
      pageUrl: 'https://example.com/',
      summary: 'Header content-security-policy not present.',
      timestamp: '2026-12-29T00:00:00.000Z',
    },
  ],
  notAssessedChecks: ['Authenticated flows'],
  limitations: ['Passive only'],
  createdAt: '2026-12-29T00:00:00.000Z',
  updatedAt: '2026-12-29T00:00:01.000Z',
};

describe('zip-export', () => {
  it('generates a valid sanitized filename', () => {
    expect(buildSafeZipFilename(sampleScan)).toBe('vibelytics-example.com-12345678.zip');
  });

  it('produces a valid ZIP archive containing JSON, CSV, and Markdown report files', async () => {
    const buffer = await buildScanReportZip(sampleScan);
    const loaded = await JSZip.loadAsync(buffer);
    const names = Object.keys(loaded.files);

    expect(names).toEqual(
      expect.arrayContaining(['report.json', 'summary.md', 'evidence.json', 'findings.csv', 'pages.csv']),
    );

    const summary = await loaded.file('summary.md')!.async('string');
    expect(summary).toContain('Example.com'.toLowerCase());
    expect(summary).toContain('SEC-MISSING-CSP');

    const findingsCsv = await loaded.file('findings.csv')!.async('string');
    expect(findingsCsv).toContain('Missing Content-Security-Policy (CSP) header');
  });
});

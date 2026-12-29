import JSZip from 'jszip';
import type { WebsiteScanRecord } from '@/lib/types/website-scan';

function csvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeZipFilename(scan: WebsiteScanRecord): string {
  const safeHost = scan.hostname.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').slice(0, 60) || 'site';
  const shortId = scan.id.replace(/[^a-z0-9]+/gi, '').slice(0, 8) || 'report';
  return `vibelytics-${safeHost}-${shortId}.zip`;
}

export function buildScanMarkdownSummary(scan: WebsiteScanRecord): string {
  const lines: string[] = [
    `# Vibelytics Audit Report: ${scan.hostname}`,
    '',
    `- **Scan ID:** ${scan.id}`,
    `- **Target URL:** ${scan.targetUrl}`,
    `- **Final URL:** ${scan.finalUrl}`,
    `- **Status:** ${scan.status}`,
    `- **Health Score:** ${scan.healthScore !== null ? `${scan.healthScore}/100` : 'N/A'}`,
    `- **Pages Discovered / Crawled / Browser Inspected:** ${scan.pagesDiscovered} / ${scan.pagesCrawled} / ${scan.pagesInspectedInBrowser}`,
    `- **Created At:** ${scan.createdAt}`,
    scan.durationMs ? `- **Duration:** ${(scan.durationMs / 1000).toFixed(2)}s` : '',
    '',
    '## Engines',
    '',
    '| Engine | Status | Score | Findings |',
    '| --- | --- | --- | --- |',
    ...scan.engines.map(
      (e) => `| ${e.name} | ${e.status} | ${e.score !== null ? e.score : '—'} | ${e.issuesCount} |`,
    ),
    '',
  ].filter((l) => l !== '');

  if (scan.aiExplanation) {
    lines.push('## Analysis Summary', '');
    lines.push(`*Source: ${scan.aiExplanation.source} (${scan.aiExplanation.configuredModel})*`, '');
    lines.push(scan.aiExplanation.executiveSummary, '');
  }

  lines.push(`## Findings (${scan.findings.length})`, '');
  if (scan.findings.length === 0) {
    lines.push('No automated issues were detected by the active passive checks.', '');
  } else {
    for (const f of scan.findings) {
      lines.push(
        `### [${f.severity.toUpperCase()}] ${f.title}`,
        `- **Rule:** \`${f.ruleId}\` | **Engine:** ${f.engine} | **Status:** ${f.status} | **Confidence:** ${f.confidence}`,
        `- **Page:** ${f.pageUrl}`,
        `- **Summary:** ${f.summary}`,
        `- **Impact:** ${f.impact}`,
        `- **Recommended Fix:** ${f.recommendation}`,
        `- **Evidence IDs:** ${f.evidenceIds.join(', ')}`,
        '',
      );
    }
  }

  if (scan.notAssessedChecks.length > 0) {
    lines.push('## Not Assessed Checks', '');
    for (const item of scan.notAssessedChecks) lines.push(`- ${item}`);
    lines.push('');
  }

  if (scan.limitations.length > 0) {
    lines.push('## Limitations', '');
    for (const item of scan.limitations) lines.push(`- ${item}`);
    lines.push('');
  }

  return lines.join('\n');
}

export async function buildScanReportZip(scan: WebsiteScanRecord): Promise<Buffer> {
  const zip = new JSZip();

  zip.file('report.json', JSON.stringify(scan, null, 2));
  zip.file('summary.md', buildScanMarkdownSummary(scan));
  zip.file('evidence.json', JSON.stringify(scan.evidence, null, 2));

  const findingsCsv = [
    ['id', 'ruleId', 'engine', 'severity', 'confidence', 'status', 'title', 'pageUrl', 'summary', 'recommendation', 'evidenceIds'].join(','),
    ...scan.findings.map((f) =>
      [
        f.id,
        f.ruleId,
        f.engine,
        f.severity,
        f.confidence,
        f.status,
        f.title,
        f.pageUrl,
        f.summary,
        f.recommendation,
        f.evidenceIds.join(' '),
      ]
        .map(csvCell)
        .join(','),
    ),
  ].join('\n');
  zip.file('findings.csv', findingsCsv);

  const pagesCsv = [
    ['url', 'finalUrl', 'statusCode', 'depth', 'title', 'responseTimeMs', 'sizeBytes', 'robotsAllowed', 'fetchError'].join(','),
    ...scan.pages.map((p) =>
      [p.url, p.finalUrl, p.statusCode, p.depth, p.title, p.responseTimeMs, p.sizeBytes, p.robotsAllowed, p.fetchError ?? '']
        .map(csvCell)
        .join(','),
    ),
  ].join('\n');
  zip.file('pages.csv', pagesCsv);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

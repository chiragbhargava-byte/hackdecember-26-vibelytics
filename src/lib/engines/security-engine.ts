import { redactSecrets } from '@/lib/analyzers/redact';
import type {
  CrawledPage,
  EngineSummary,
  WebsiteEvidence,
  WebsiteFinding,
} from '@/lib/types/website-scan';

function calcScore(findings: WebsiteFinding[]): number {
  const penalties = { critical: 35, high: 18, medium: 8, low: 3, info: 0 };
  const total = findings.reduce((acc, f) => acc + penalties[f.severity], 0);
  return Math.max(0, 100 - total);
}

const RESPONSE_SECRET_PATTERNS: Array<{ id: string; label: string; regex: RegExp }> = [
  { id: 'stripe_live', label: 'Stripe live secret key', regex: /\bsk_live_[a-zA-Z0-9]{16,}\b/ },
  { id: 'aws_key', label: 'AWS access key ID', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'github_token', label: 'GitHub personal access token', regex: /\bgh[pousr]_[a-zA-Z0-9]{20,}\b/ },
  { id: 'private_key', label: 'Private key PEM block', regex: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
];

export function runSecurityEngine(
  scanId: string,
  pages: CrawledPage[],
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
    const evId = `ev-sec-${c}`;
    evidence.push({ id: evId, scanId, category: 'security', timestamp: now, ...ev });
    findings.push({
      id: `find-sec-${c}`,
      scanId,
      engine: 'security',
      evidenceIds: [evId],
      detectedAt: now,
      ...item,
    });
  };

  const primaryPage = pages.find((p) => p.depth === 0 && p.statusCode > 0 && p.statusCode < 400)
    ?? pages.find((p) => p.statusCode > 0 && p.statusCode < 400);

  if (primaryPage) {
    const isHttps = primaryPage.finalUrl.startsWith('https://');
    if (!isHttps) {
      addFinding(
        {
          ruleId: 'SEC-NO-HTTPS',
          severity: 'high',
          confidence: 'high',
          status: 'confirmed',
          title: 'Website served over insecure HTTP',
          summary: `Final URL ${primaryPage.finalUrl} does not enforce HTTPS encryption.`,
          impact: 'Traffic can be intercepted or modified in transit by network attackers.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Enable TLS/HTTPS and redirect all HTTP requests to HTTPS.',
        },
        {
          type: 'http_response',
          pageUrl: primaryPage.finalUrl,
          summary: `Final protocol is HTTP on ${primaryPage.finalUrl}`,
          statusCode: primaryPage.statusCode,
        },
      );
    }

    const h = primaryPage.headers;

    if (!h['content-security-policy']) {
      addFinding(
        {
          ruleId: 'SEC-MISSING-CSP',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: 'Missing Content-Security-Policy (CSP) header',
          summary: `No Content-Security-Policy response header was observed on ${primaryPage.finalUrl}.`,
          impact: 'Weakens defense-in-depth against cross-site scripting (XSS) and unauthorized script injection.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Define a Content-Security-Policy header restricting script, style, and connect sources.',
        },
        {
          type: 'security_header',
          pageUrl: primaryPage.finalUrl,
          summary: 'Header "content-security-policy" not present.',
        },
      );
    }

    if (isHttps && !h['strict-transport-security']) {
      addFinding(
        {
          ruleId: 'SEC-MISSING-HSTS',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: 'Missing Strict-Transport-Security (HSTS) header',
          summary: `HTTPS response from ${primaryPage.finalUrl} omits the HSTS header.`,
          impact: 'Browsers may attempt an initial plaintext HTTP connection susceptible to downgrade attacks.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Add Strict-Transport-Security: max-age=31536000; includeSubDomains.',
        },
        {
          type: 'security_header',
          pageUrl: primaryPage.finalUrl,
          summary: 'Header "strict-transport-security" not present.',
        },
      );
    }

    if (h['x-content-type-options']?.toLowerCase() !== 'nosniff') {
      addFinding(
        {
          ruleId: 'SEC-MISSING-NOSNIFF',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: 'Missing X-Content-Type-Options: nosniff header',
          summary: `Response from ${primaryPage.finalUrl} does not set X-Content-Type-Options: nosniff.`,
          impact: 'Allows older browsers to MIME-sniff responses away from declared content types.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Set response header X-Content-Type-Options: nosniff.',
        },
        {
          type: 'security_header',
          pageUrl: primaryPage.finalUrl,
          summary: `x-content-type-options value: ${h['x-content-type-options'] ?? '(missing)'}`,
        },
      );
    }

    if (!h['referrer-policy']) {
      addFinding(
        {
          ruleId: 'SEC-MISSING-REFERRER-POLICY',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: 'Missing Referrer-Policy header',
          summary: `Response from ${primaryPage.finalUrl} does not specify a Referrer-Policy.`,
          impact: 'Full URL paths or query parameters may be leaked to third-party origins in Referer headers.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Set Referrer-Policy: strict-origin-when-cross-origin.',
        },
        {
          type: 'security_header',
          pageUrl: primaryPage.finalUrl,
          summary: 'Header "referrer-policy" not present.',
        },
      );
    }

    const xfo = h['x-frame-options'];
    const hasFrameAncestors = h['content-security-policy']?.toLowerCase().includes('frame-ancestors');
    if (!xfo && !hasFrameAncestors) {
      addFinding(
        {
          ruleId: 'SEC-MISSING-FRAME-PROTECTION',
          severity: 'low',
          confidence: 'high',
          status: 'confirmed',
          title: 'Missing clickjacking protection (X-Frame-Options / frame-ancestors)',
          summary: `Neither X-Frame-Options nor CSP frame-ancestors was present on ${primaryPage.finalUrl}.`,
          impact: 'Other websites may be able to embed this page in an iframe for clickjacking.',
          pageUrl: primaryPage.finalUrl,
          recommendation: 'Set X-Frame-Options: DENY (or SAMEORIGIN) or CSP frame-ancestors.',
        },
        {
          type: 'security_header',
          pageUrl: primaryPage.finalUrl,
          summary: 'No X-Frame-Options or CSP frame-ancestors directive detected.',
        },
      );
    }
  }

  // Mixed content & exposed secrets in public HTML responses
  for (const page of pages) {
    if (!page.robotsAllowed || page.statusCode === 0) continue;

    if (page.hasMixedContent) {
      addFinding(
        {
          ruleId: 'SEC-MIXED-CONTENT',
          severity: 'medium',
          confidence: 'high',
          status: 'confirmed',
          title: `Mixed content (HTTP resources on HTTPS page)`,
          summary: `HTTPS page ${page.finalUrl} references one or more insecure http:// scripts, stylesheets, or images.`,
          impact: 'Browsers block active mixed content or downgrade transport security.',
          pageUrl: page.finalUrl,
          recommendation: 'Update all subresource URLs to https://.',
        },
        {
          type: 'mixed_content',
          pageUrl: page.finalUrl,
          summary: 'Insecure http:// subresource detected on HTTPS page.',
        },
      );
    }

    if (page.htmlSnippet) {
      for (const pat of RESPONSE_SECRET_PATTERNS) {
        if (pat.regex.test(page.htmlSnippet)) {
          addFinding(
            {
              ruleId: 'SEC-PUBLIC-SECRET',
              severity: 'critical',
              confidence: 'high',
              status: 'confirmed',
              title: `Potential ${pat.label} exposed in public HTML response`,
              summary: `A pattern matching ${pat.label} appeared in the publicly fetched HTML of ${page.finalUrl}. Value is redacted.`,
              impact: 'Anyone visiting the site can extract and abuse this credential.',
              pageUrl: page.finalUrl,
              recommendation: 'Revoke/rotate the credential immediately and keep secrets strictly server-side.',
            },
            {
              type: 'response_secret',
              pageUrl: page.finalUrl,
              summary: `Matched ${pat.label} pattern (redacted).`,
              rawValue: redactSecrets(pat.label),
            },
          );
        }
      }
    }
  }

  return {
    findings,
    evidence,
    summary: {
      id: 'security',
      name: 'Security Observations',
      description: 'HTTPS, security response headers, mixed content & redacted secret patterns in public responses.',
      status: primaryPage ? 'completed' : 'not_assessed',
      score: primaryPage ? calcScore(findings) : null,
      issuesCount: findings.length,
      limitations: [
        'Passive observation of public HTTP responses only. No exploitation, fuzzing, or authenticated testing performed.',
        'Absence of findings does NOT guarantee the website is secure.',
      ],
    },
  };
}

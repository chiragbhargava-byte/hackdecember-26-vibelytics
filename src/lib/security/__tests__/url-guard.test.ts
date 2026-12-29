import { describe, it, expect } from 'vitest';
import { isBlockedIp, normalizePublicUrlSyntax } from '@/lib/security/url-guard';
import { parseRobotsTxt } from '@/lib/crawler/robots';

describe('SSRF URL guard & robots.txt', () => {
  it('blocks private, loopback, link-local, metadata, and IPv6 local addresses', () => {
    expect(isBlockedIp('127.0.0.1')).toBe(true);
    expect(isBlockedIp('10.0.0.5')).toBe(true);
    expect(isBlockedIp('172.16.0.1')).toBe(true);
    expect(isBlockedIp('192.168.1.1')).toBe(true);
    expect(isBlockedIp('169.254.169.254')).toBe(true);
    expect(isBlockedIp('0.0.0.0')).toBe(true);
    expect(isBlockedIp('::1')).toBe(true);
    expect(isBlockedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedIp('fe80::1')).toBe(true);
    expect(isBlockedIp('fc00::1')).toBe(true);

    expect(isBlockedIp('93.184.216.34')).toBe(false);
    expect(isBlockedIp('1.1.1.1')).toBe(false);
  });

  it('rejects non-HTTP protocols, credentials, and localhost hostnames', () => {
    expect(normalizePublicUrlSyntax('file:///etc/passwd').ok).toBe(false);
    expect(normalizePublicUrlSyntax('ftp://example.com').ok).toBe(false);
    expect(normalizePublicUrlSyntax('https://user:pass@example.com').ok).toBe(false);
    expect(normalizePublicUrlSyntax('http://localhost:3000').ok).toBe(false);
    expect(normalizePublicUrlSyntax('http://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(normalizePublicUrlSyntax('https://example.com').ok).toBe(true);
  });

  it('parses robots.txt disallow and allow directives accurately', () => {
    const robots = parseRobotsTxt(`
User-agent: *
Disallow: /admin
Disallow: /private/
Allow: /private/public
`);
    expect(robots.isAllowed('/')).toBe(true);
    expect(robots.isAllowed('/about')).toBe(true);
    expect(robots.isAllowed('/admin')).toBe(false);
    expect(robots.isAllowed('/private/secret')).toBe(false);
    expect(robots.isAllowed('/private/public')).toBe(true);
  });
});

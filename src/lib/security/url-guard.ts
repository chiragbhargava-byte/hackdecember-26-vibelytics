import dns from 'dns/promises';
import net from 'net';

export interface UrlValidationOk {
  ok: true;
  url: URL;
  normalizedUrl: string;
  origin: string;
  hostname: string;
  resolvedIps: string[];
}

export interface UrlValidationError {
  ok: false;
  error: string;
}

export type UrlGuardResult = UrlValidationOk | UrlValidationError;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ip: string, cidrBase: string, prefixLen: number): boolean {
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(cidrBase) & mask);
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();

  // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) {
      return isBlockedIp(mapped);
    }
  }

  const version = net.isIP(ip);
  if (version === 4) {
    return (
      inCidr4(ip, '0.0.0.0', 8) || // Current network
      inCidr4(ip, '10.0.0.0', 8) || // RFC1918 private
      inCidr4(ip, '100.64.0.0', 10) || // CGNAT
      inCidr4(ip, '127.0.0.0', 8) || // Loopback
      inCidr4(ip, '169.254.0.0', 16) || // Link-local & cloud metadata (169.254.169.254)
      inCidr4(ip, '172.16.0.0', 12) || // RFC1918 private
      inCidr4(ip, '192.0.0.0', 24) || // IETF protocol assignments
      inCidr4(ip, '192.0.2.0', 24) || // TEST-NET-1
      inCidr4(ip, '192.168.0.0', 16) || // RFC1918 private
      inCidr4(ip, '198.18.0.0', 15) || // Benchmarking
      inCidr4(ip, '198.51.100.0', 24) || // TEST-NET-2
      inCidr4(ip, '203.0.113.0', 24) || // TEST-NET-3
      inCidr4(ip, '224.0.0.0', 4) || // Multicast
      inCidr4(ip, '240.0.0.0', 4) // Reserved
    );
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1' || ip === '0:0:0:0:0:0:0:1') return true;
    // Unique local address fc00::/7
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    // Link-local fe80::/10
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true;
    }
    // Multicast ff00::/8
    if (ip.startsWith('ff')) return true;
    return false;
  }

  return true;
}

export function normalizePublicUrlSyntax(rawUrl: string): { ok: true; url: URL } | UrlValidationError {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Website URL is required.' };
  }

  // Only allow explicit http:// or https://, or prepend https:// if no scheme is given
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Invalid website URL format. Example: https://example.com' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: `Unsupported protocol "${parsed.protocol}". Only http:// and https:// are allowed.` };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs containing embedded credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: `Scanning "${host}" is blocked for security reasons (internal/local host).` };
  }

  if (net.isIP(host) && isBlockedIp(host)) {
    return { ok: false, error: `Scanning private or reserved IP address "${host}" is blocked.` };
  }

  if (!net.isIP(host) && !host.includes('.')) {
    return { ok: false, error: 'Enter a valid public domain name (e.g. https://example.com).' };
  }

  parsed.hash = '';
  return { ok: true, url: parsed };
}

async function resolvePublicDnsViaDoh(host: string): Promise<string[]> {
  const ips: string[] = [];
  for (const recordType of ['A', 'AAAA'] as const) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(
          `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${recordType}`,
          {
            headers: { Accept: 'application/dns-json' },
            signal: controller.signal,
          },
        );
        if (!res.ok) continue;
        const data = (await res.json()) as {
          Answer?: Array<{ type: number; data: string }>;
        };
        for (const ans of data.Answer ?? []) {
          if ((ans.type === 1 || ans.type === 28) && net.isIP(ans.data)) {
            ips.push(ans.data);
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // ignore individual record-type DoH failure
    }
  }
  return Array.from(new Set(ips));
}

export async function validatePublicUrl(rawUrl: string): Promise<UrlGuardResult> {
  const syntax = normalizePublicUrlSyntax(rawUrl);
  if (!syntax.ok) return syntax;

  const { url } = syntax;
  const host = url.hostname.toLowerCase();

  let resolvedIps: string[] = [];
  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      return { ok: false, error: `IP address ${host} is blocked by SSRF protection.` };
    }
    resolvedIps = [host];
  } else {
    try {
      const lookups = await dns.lookup(host, { all: true, verbatim: true });
      resolvedIps = lookups.map((l) => l.address);
    } catch (err) {
      const dohIps = await resolvePublicDnsViaDoh(host);
      if (dohIps.length > 0) {
        resolvedIps = dohIps;
      } else {
        const msg = err instanceof Error ? err.message : 'DNS resolution failed';
        return { ok: false, error: `Could not resolve hostname "${host}": ${msg}` };
      }
    }

    if (!resolvedIps.length) {
      return { ok: false, error: `DNS lookup returned no addresses for ${host}.` };
    }
    for (const ip of resolvedIps) {
      if (isBlockedIp(ip)) {
        return {
          ok: false,
          error: `Host "${host}" resolved to a blocked private/reserved IP (${ip}).`,
        };
      }
    }
  }

  const normalizedUrl = url.pathname === '/' && !url.search
    ? url.origin + '/'
    : url.toString();

  return {
    ok: true,
    url,
    normalizedUrl,
    origin: url.origin,
    hostname: host,
    resolvedIps,
  };
}

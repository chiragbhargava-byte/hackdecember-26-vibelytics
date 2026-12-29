import { validatePublicUrl } from '@/lib/security/url-guard';

export interface RobotsResult {
  found: boolean;
  disallowedPaths: string[];
  allowPaths: string[];
  isAllowed: (pathname: string) => boolean;
}

export function parseRobotsTxt(content: string): RobotsResult {
  const lines = content.split(/\r?\n/);
  const disallowedPaths: string[] = [];
  const allowPaths: string[] = [];

  let inStarAgent = false;
  let matchedSpecificVibelytics = false;
  let sawAnyRuleForGroup = false;

  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === 'user-agent') {
      const agent = value.toLowerCase();
      if (sawAnyRuleForGroup) {
        inStarAgent = false;
        matchedSpecificVibelytics = false;
        sawAnyRuleForGroup = false;
      }
      if (agent === '*') {
        inStarAgent = true;
      } else if (agent.includes('vibelytics')) {
        matchedSpecificVibelytics = true;
      }
      continue;
    }

    if (inStarAgent || matchedSpecificVibelytics) {
      sawAnyRuleForGroup = true;
      if (key === 'disallow' && value) {
        disallowedPaths.push(value);
      } else if (key === 'allow' && value) {
        allowPaths.push(value);
      }
    }
  }

  const isAllowed = (pathname: string): boolean => {
    const path = pathname || '/';
    let longestAllow = -1;
    let longestDisallow = -1;

    for (const rule of allowPaths) {
      const prefix = rule.replace(/\*.*$/, '');
      if (path.startsWith(prefix) && rule.length > longestAllow) {
        longestAllow = rule.length;
      }
    }
    for (const rule of disallowedPaths) {
      if (rule === '/') {
        longestDisallow = Math.max(longestDisallow, 1);
        continue;
      }
      const prefix = rule.replace(/\*.*$/, '');
      if (path.startsWith(prefix) && rule.length > longestDisallow) {
        longestDisallow = rule.length;
      }
    }

    if (longestDisallow === -1) return true;
    return longestAllow >= longestDisallow;
  };

  return {
    found: true,
    disallowedPaths,
    allowPaths,
    isAllowed,
  };
}

export async function fetchRobotsTxt(origin: string): Promise<RobotsResult> {
  const robotsUrl = `${origin}/robots.txt`;
  const guard = await validatePublicUrl(robotsUrl);
  if (!guard.ok) {
    return { found: false, disallowedPaths: [], allowPaths: [], isAllowed: () => true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(guard.normalizedUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'VibelyticsBot/1.0 (+https://vibelytics.dev)',
        Accept: 'text/plain,*/*',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { found: false, disallowedPaths: [], allowPaths: [], isAllowed: () => true };
    }
    const text = (await res.text()).slice(0, 64_000);
    return parseRobotsTxt(text);
  } catch {
    return { found: false, disallowedPaths: [], allowPaths: [], isAllowed: () => true };
  } finally {
    clearTimeout(timer);
  }
}

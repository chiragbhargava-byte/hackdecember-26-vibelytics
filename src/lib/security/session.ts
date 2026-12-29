import crypto from 'crypto';
import type { NextResponse } from 'next/server';

export const VISITOR_SESSION_COOKIE = 'vibelytics_sid';

const SESSION_ID_RE = /^[a-f0-9]{32,64}$/i;

export function isValidVisitorSessionId(value: string | undefined | null): value is string {
  return typeof value === 'string' && SESSION_ID_RE.test(value);
}

export function getVisitorSessionIdFromCookieHeader(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name !== VISITOR_SESSION_COOKIE) continue;
    const raw = decodeURIComponent(part.slice(idx + 1).trim());
    if (isValidVisitorSessionId(raw)) {
      return raw;
    }
  }
  return undefined;
}

export function getVisitorSessionIdFromRequest(req: Request): string | undefined {
  return getVisitorSessionIdFromCookieHeader(req.headers.get('cookie'));
}

export function getOrCreateVisitorSessionId(req: Request): {
  sessionId: string;
  isNew: boolean;
} {
  const existing = getVisitorSessionIdFromRequest(req);
  if (existing) {
    return { sessionId: existing, isNew: false };
  }
  return {
    sessionId: crypto.randomBytes(24).toString('hex'),
    isNew: true,
  };
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.url.startsWith('https://');
}

export function attachVisitorSessionCookie(
  res: NextResponse,
  sessionId: string,
  secure = false,
): void {
  res.cookies.set(VISITOR_SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

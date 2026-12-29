import { after, NextResponse } from 'next/server';
import { startSampleWebsiteScan, startWebsiteScan } from '@/lib/orchestrator/website-scan';
import { isSampleWebsiteUrl } from '@/lib/fixtures/sample-website';
import {
  listWebsiteScanRecordsForOwner,
  sanitizeWebsiteScanForClient,
} from '@/lib/store/website-scan-store';
import { normalizePublicUrlSyntax } from '@/lib/security/url-guard';
import {
  attachVisitorSessionCookie,
  getOrCreateVisitorSessionId,
  getVisitorSessionIdFromRequest,
  isHttpsRequest,
} from '@/lib/security/session';

export const maxDuration = 60;

export async function GET(req: Request) {
  const sessionId = getVisitorSessionIdFromRequest(req);
  const records = await listWebsiteScanRecordsForOwner(sessionId);
  const scans = records.map(sanitizeWebsiteScanForClient);
  return NextResponse.json({ scans });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      websiteUrl?: string;
      repoUrl?: string;
      maxPages?: number;
      maxBrowserPages?: number;
    };

    const websiteUrl = body.websiteUrl?.trim() ?? '';
    const syntax = normalizePublicUrlSyntax(websiteUrl);
    if (!syntax.ok) {
      return NextResponse.json({ error: syntax.error }, { status: 400 });
    }

    const { sessionId, isNew } = getOrCreateVisitorSessionId(req);
    const hasSharedStore = Boolean(
      process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    );
    const isServerless = Boolean(process.env.VERCEL);
    const useAsyncAfter = !isServerless || hasSharedStore;

    const scheduleBackground = useAsyncAfter
      ? (task: () => Promise<import('@/lib/types/website-scan').WebsiteScanRecord>) => {
          after(async () => {
            await task();
          });
        }
      : undefined;

    const scan = isSampleWebsiteUrl(syntax.url.toString())
      ? await startSampleWebsiteScan({
          ownerSessionId: sessionId,
          scheduleBackground,
        })
      : await startWebsiteScan(syntax.url.toString(), {
          repoUrl: body.repoUrl?.trim() || undefined,
          ownerSessionId: sessionId,
          maxPages: body.maxPages ?? (isServerless ? 4 : 10),
          maxBrowserPages: body.maxBrowserPages ?? (isServerless ? 2 : 4),
          scheduleBackground,
          skipBrowser: false,
        });

    const res = NextResponse.json(
      { scanId: scan.id, status: scan.status, scan: sanitizeWebsiteScanForClient(scan) },
      { status: 201 },
    );
    if (isNew) {
      attachVisitorSessionCookie(res, sessionId, isHttpsRequest(req));
    }
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid request payload.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

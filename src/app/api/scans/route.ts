import { NextResponse } from 'next/server';
import { startWebsiteScan } from '@/lib/orchestrator/website-scan';
import { listWebsiteScanRecords } from '@/lib/store/website-scan-store';
import { normalizePublicUrlSyntax } from '@/lib/security/url-guard';

export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({ scans: listWebsiteScanRecords() });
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

    const isServerless = Boolean(process.env.VERCEL);
    const scan = await startWebsiteScan(syntax.url.toString(), {
      repoUrl: body.repoUrl?.trim() || undefined,
      maxPages: body.maxPages ?? (isServerless ? 4 : 10),
      maxBrowserPages: body.maxBrowserPages ?? (isServerless ? 2 : 4),
      background: !isServerless,
      skipBrowser: false,
    });

    return NextResponse.json({ scanId: scan.id, status: scan.status, scan }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid request payload.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

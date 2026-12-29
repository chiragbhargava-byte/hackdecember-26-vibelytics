import { NextResponse } from 'next/server';
import { startScan } from '@/lib/orchestrator/run-scan';
import { parseGitHubRepoUrl } from '@/lib/github/url-parser';
import { listScanRecords } from '@/lib/store/scan-store';

export async function GET() {
  return NextResponse.json({ scans: listScanRecords() });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      repoUrl?: string;
      ref?: string;
      isDemo?: boolean;
    };

    const repoUrl = body.repoUrl?.trim() ?? '';
    if (!body.isDemo) {
      const parsed = parseGitHubRepoUrl(repoUrl);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
    }

    const scan = await startScan(repoUrl, {
      ref: body.ref?.trim() || undefined,
      isDemo: Boolean(body.isDemo),
    });

    if (scan.status === 'failed') {
      return NextResponse.json({ scanId: scan.id, status: scan.status, error: scan.error }, { status: 422 });
    }

    return NextResponse.json({ scanId: scan.id, status: scan.status, scan }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid request payload.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

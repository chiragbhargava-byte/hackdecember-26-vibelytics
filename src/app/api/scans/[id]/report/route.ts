import { NextResponse } from 'next/server';
import {
  getWebsiteScanRecordForOwner,
  sanitizeWebsiteScanForClient,
} from '@/lib/store/website-scan-store';
import { getVisitorSessionIdFromRequest } from '@/lib/security/session';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const sessionId = getVisitorSessionIdFromRequest(req);
  const scan = await getWebsiteScanRecordForOwner(id, sessionId);
  if (!scan) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }
  return NextResponse.json({ report: sanitizeWebsiteScanForClient(scan) });
}

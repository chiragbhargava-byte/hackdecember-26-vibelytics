import { NextResponse } from 'next/server';
import { getWebsiteScanRecordForOwner } from '@/lib/store/website-scan-store';
import { getVisitorSessionIdFromRequest } from '@/lib/security/session';
import { buildSafeZipFilename, buildScanReportZip } from '@/lib/reporting/zip-export';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const sessionId = getVisitorSessionIdFromRequest(req);
  const scan = await getWebsiteScanRecordForOwner(id, sessionId);
  if (!scan) {
    return NextResponse.json({ error: 'Scan report not found.' }, { status: 404 });
  }

  const buffer = await buildScanReportZip(scan);
  const filename = buildSafeZipFilename(scan);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

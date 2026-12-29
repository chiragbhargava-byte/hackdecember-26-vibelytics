import { NextResponse } from 'next/server';
import { getWebsiteScanRecord } from '@/lib/store/website-scan-store';
import { buildSafeZipFilename, buildScanReportZip } from '@/lib/reporting/zip-export';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const scan = getWebsiteScanRecord(id);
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

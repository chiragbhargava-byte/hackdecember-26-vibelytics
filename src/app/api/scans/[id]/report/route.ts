import { NextResponse } from 'next/server';
import { getWebsiteScanRecord } from '@/lib/store/website-scan-store';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const scan = getWebsiteScanRecord(id);
  if (!scan) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }
  return NextResponse.json({ report: scan });
}

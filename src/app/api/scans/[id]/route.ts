import { NextResponse } from 'next/server';
import { getScanRecord } from '@/lib/store/scan-store';
import { ensureDemoScan } from '@/lib/orchestrator/run-scan';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const scan = id === 'demo' ? await ensureDemoScan() : getScanRecord(id);
  if (!scan) {
    return NextResponse.json({ error: 'Scan not found.' }, { status: 404 });
  }
  return NextResponse.json({ scan });
}

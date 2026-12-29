import type { WebsiteScanRecord } from '@/lib/types/website-scan';

export async function createRealWebsiteScan(payload: {
  websiteUrl: string;
  repoUrl?: string;
  maxPages?: number;
}): Promise<{ scanId: string; scan: WebsiteScanRecord }> {
  const res = await fetch('/api/scans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      websiteUrl: payload.websiteUrl,
      repoUrl: payload.repoUrl || undefined,
      maxPages: payload.maxPages ?? 10,
    }),
  });

  const data = (await res.json()) as {
    scanId?: string;
    scan?: WebsiteScanRecord;
    error?: string;
  };

  if (!res.ok || !data.scanId || !data.scan) {
    throw new Error(data.error ?? `Failed to start scan (HTTP ${res.status}).`);
  }

  return { scanId: data.scanId, scan: data.scan };
}

export async function listRealWebsiteScans(): Promise<WebsiteScanRecord[]> {
  const res = await fetch('/api/scans', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to load scans (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { scans?: WebsiteScanRecord[] };
  return data.scans ?? [];
}

export async function getRealWebsiteScan(scanId: string): Promise<WebsiteScanRecord> {
  const res = await fetch(`/api/scans/${encodeURIComponent(scanId)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error ?? `Scan not found (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { scan: WebsiteScanRecord };
  return data.scan;
}

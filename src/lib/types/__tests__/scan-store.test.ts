import { describe, it, expect, beforeEach } from 'vitest';
import {
  createScanRecord,
  getScanRecord,
  updateScanRecord,
  listScanRecords,
  clearScanStore,
} from '@/lib/store/scan-store';
import {
  clearWebsiteScanMemoryCacheOnly,
  clearWebsiteScanStore,
  createWebsiteScanRecord,
  getWebsiteScanRecordForOwner,
  listWebsiteScanRecordsForOwner,
  sanitizeWebsiteScanForClient,
  updateWebsiteScanRecord,
} from '@/lib/store/website-scan-store';

describe('scan-store', () => {
  beforeEach(() => {
    clearScanStore();
  });

  it('creates a scan record in queued state and retrieves it by id', () => {
    const record = createScanRecord({
      repoUrl: 'https://github.com/acme/demo-app',
      owner: 'acme',
      repo: 'demo-app',
      ref: 'main',
    });

    expect(record.id).toBeTruthy();
    expect(record.status).toBe('queued');
    expect(record.owner).toBe('acme');
    expect(record.repo).toBe('demo-app');
    expect(getScanRecord(record.id)).toEqual(record);
  });

  it('updates an existing scan record and preserves prior fields', () => {
    const record = createScanRecord({
      repoUrl: 'https://github.com/acme/demo-app',
      owner: 'acme',
      repo: 'demo-app',
      ref: 'main',
    });

    const updated = updateScanRecord(record.id, {
      status: 'completed',
      commitSha: 'abc1234',
    });

    expect(updated?.status).toBe('completed');
    expect(updated?.commitSha).toBe('abc1234');
    expect(updated?.repo).toBe('demo-app');
    expect(listScanRecords()).toHaveLength(1);
  });
});

describe('website-scan-store session isolation & persistence', () => {
  beforeEach(async () => {
    await clearWebsiteScanStore();
  });

  it('scopes reads and listings to the creator session, persists across memory cache clear, and strips ownerSessionId', async () => {
    const scanA = await createWebsiteScanRecord({
      targetUrl: 'https://example.com',
      hostname: 'example.com',
      ownerSessionId: 'a'.repeat(48),
    });
    const scanB = await createWebsiteScanRecord({
      targetUrl: 'https://vercel.com',
      hostname: 'vercel.com',
      ownerSessionId: 'b'.repeat(48),
    });

    await updateWebsiteScanRecord(scanA.id, { status: 'completed', progressPercent: 100 });

    // Simulate a separate isolate / cold start by clearing in-memory Map cache
    clearWebsiteScanMemoryCacheOnly();

    const loadedA = await getWebsiteScanRecordForOwner(scanA.id, 'a'.repeat(48));
    expect(loadedA?.id).toBe(scanA.id);
    expect(loadedA?.status).toBe('completed');
    expect(await getWebsiteScanRecordForOwner(scanA.id, 'b'.repeat(48))).toBeUndefined();
    expect(await getWebsiteScanRecordForOwner(scanA.id, undefined)).toBeUndefined();

    expect((await listWebsiteScanRecordsForOwner('a'.repeat(48))).map((s) => s.id)).toEqual([scanA.id]);
    expect((await listWebsiteScanRecordsForOwner('b'.repeat(48))).map((s) => s.id)).toEqual([scanB.id]);
    expect(await listWebsiteScanRecordsForOwner(undefined)).toEqual([]);

    const sanitized = sanitizeWebsiteScanForClient(scanA);
    expect('ownerSessionId' in sanitized).toBe(false);
  });
});

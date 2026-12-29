import { describe, it, expect, beforeEach } from 'vitest';
import {
  createScanRecord,
  getScanRecord,
  updateScanRecord,
  listScanRecords,
  clearScanStore,
} from '@/lib/store/scan-store';
import {
  clearWebsiteScanStore,
  createWebsiteScanRecord,
  getWebsiteScanRecordForOwner,
  listWebsiteScanRecordsForOwner,
  sanitizeWebsiteScanForClient,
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

describe('website-scan-store session isolation', () => {
  beforeEach(() => {
    clearWebsiteScanStore();
  });

  it('scopes reads and listings to the creator session and strips ownerSessionId', () => {
    const scanA = createWebsiteScanRecord({
      targetUrl: 'https://example.com',
      hostname: 'example.com',
      ownerSessionId: 'a'.repeat(48),
    });
    const scanB = createWebsiteScanRecord({
      targetUrl: 'https://vercel.com',
      hostname: 'vercel.com',
      ownerSessionId: 'b'.repeat(48),
    });

    expect(getWebsiteScanRecordForOwner(scanA.id, 'a'.repeat(48))?.id).toBe(scanA.id);
    expect(getWebsiteScanRecordForOwner(scanA.id, 'b'.repeat(48))).toBeUndefined();
    expect(getWebsiteScanRecordForOwner(scanA.id, undefined)).toBeUndefined();

    expect(listWebsiteScanRecordsForOwner('a'.repeat(48)).map((s) => s.id)).toEqual([scanA.id]);
    expect(listWebsiteScanRecordsForOwner('b'.repeat(48)).map((s) => s.id)).toEqual([scanB.id]);
    expect(listWebsiteScanRecordsForOwner(undefined)).toEqual([]);

    const sanitized = sanitizeWebsiteScanForClient(scanA);
    expect('ownerSessionId' in sanitized).toBe(false);
  });
});

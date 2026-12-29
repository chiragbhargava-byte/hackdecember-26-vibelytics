import { describe, it, expect, beforeEach } from 'vitest';
import {
  createScanRecord,
  getScanRecord,
  updateScanRecord,
  listScanRecords,
  clearScanStore,
} from '@/lib/store/scan-store';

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

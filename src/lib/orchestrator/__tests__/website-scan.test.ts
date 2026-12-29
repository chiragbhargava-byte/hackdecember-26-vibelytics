import { describe, it, expect, beforeEach } from 'vitest';
import { startSampleWebsiteScan, startWebsiteScan } from '@/lib/orchestrator/website-scan';
import {
  clearWebsiteScanMemoryCacheOnly,
  clearWebsiteScanStore,
  getWebsiteScanRecordForOwner,
} from '@/lib/store/website-scan-store';

describe('website-scan orchestrator regression tests', () => {
  beforeEach(async () => {
    await clearWebsiteScanStore();
  });

  it('fails cleanly on invalid URLs without infinite loading or demo fallback', async () => {
    const owner = 'a'.repeat(48);
    const result = await startWebsiteScan('http://127.0.0.1:8080', {
      ownerSessionId: owner,
      skipBrowser: true,
    });

    expect(result.status).toBe('failed');
    expect(result.stage).toBe('failed');
    expect(result.error).toBeTruthy();
    expect(result.findings).toHaveLength(0);

    clearWebsiteScanMemoryCacheOnly();
    const persisted = await getWebsiteScanRecordForOwner(result.id, owner);
    expect(persisted?.status).toBe('failed');
    expect(persisted?.error).toBe(result.error);
  });

  it('fails cleanly on unreachable domains', async () => {
    const owner = 'b'.repeat(48);
    const result = await startWebsiteScan('https://nonexistent-domain-vibelytics-test-12345.invalid', {
      ownerSessionId: owner,
      skipBrowser: true,
      overallTimeoutMs: 10_000,
    });

    expect(result.status).toBe('failed');
    expect(result.stage).toBe('failed');
    expect(result.error).toBeTruthy();
  });

  it('supports scheduled background execution and persists terminal state across cache clears', async () => {
    const owner = 'c'.repeat(48);
    let scheduledTask: (() => Promise<unknown>) | null = null;

    const queued = await startWebsiteScan('http://localhost:3000', {
      ownerSessionId: owner,
      scheduleBackground: (task) => {
        scheduledTask = task;
      },
    });

    expect(queued.status).toBe('queued');
    expect(scheduledTask).not.toBeNull();

    await scheduledTask!();
    clearWebsiteScanMemoryCacheOnly();

    const persisted = await getWebsiteScanRecordForOwner(queued.id, owner);
    expect(persisted?.status).toBe('failed');
    expect(persisted?.error).toContain('blocked');
  });

  it('runs all 5 real engines on the sample target and surfaces problems across all 5 categories', async () => {
    const owner = 'd'.repeat(48);
    const sample = await startSampleWebsiteScan({ ownerSessionId: owner });

    expect(sample.status).toBe('completed');
    expect(sample.healthScore).not.toBeNull();
    const categories = new Set(sample.findings.map((f) => f.engine));
    expect(categories.has('frontend')).toBe(true);
    expect(categories.has('backend')).toBe(true);
    expect(categories.has('database')).toBe(true);
    expect(categories.has('security')).toBe(true);
    expect(categories.has('seo')).toBe(true);
  });
});

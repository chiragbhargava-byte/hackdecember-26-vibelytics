import { describe, it, expect, beforeEach } from 'vitest';
import { startScan } from '@/lib/orchestrator/run-scan';
import { DEMO_REPO_URL } from '@/lib/fixtures/demo-repo';
import { clearScanStore, getScanRecord } from '@/lib/store/scan-store';

describe('run-scan orchestrator', () => {
  beforeEach(() => {
    clearScanStore();
  });

  it('executes end-to-end demo scan with pinned commit, findings, correlation, and AI fallback', async () => {
    const result = await startScan(DEMO_REPO_URL, { isDemo: true });

    expect(result.status).toBe('completed');
    expect(result.commitSha).toBe('7f3a9c2e1b4d8f05a6c3e2d1b9a8f7e6c5d4b3a2');
    expect(result.findings.length).toBeGreaterThanOrEqual(3);
    expect(result.correlationGroups.length).toBeGreaterThanOrEqual(1);
    expect(result.evidence.length).toBeGreaterThanOrEqual(4);
    expect(result.coverage?.overallScore).not.toBeNull();
    expect(result.aiExplanation?.executiveSummary).toBeTruthy();

    const stored = getScanRecord(result.id);
    expect(stored?.status).toBe('completed');
  });
});

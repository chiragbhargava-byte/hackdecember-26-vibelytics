import crypto from 'crypto';
import type { ScanRecord } from '@/lib/types/scan';

const globalForStore = globalThis as typeof globalThis & {
  __vibelyticsScanStore?: Map<string, ScanRecord>;
};

function getStore(): Map<string, ScanRecord> {
  if (!globalForStore.__vibelyticsScanStore) {
    globalForStore.__vibelyticsScanStore = new Map<string, ScanRecord>();
  }
  return globalForStore.__vibelyticsScanStore;
}

export interface CreateScanInput {
  id?: string;
  repoUrl: string;
  owner: string;
  repo: string;
  ref: string;
  commitSha?: string;
  isDemo?: boolean;
}

export function createScanRecord(input: CreateScanInput): ScanRecord {
  const now = new Date().toISOString();
  const record: ScanRecord = {
    id: input.id ?? crypto.randomUUID(),
    repoUrl: input.repoUrl,
    owner: input.owner,
    repo: input.repo,
    ref: input.ref,
    commitSha: input.commitSha ?? '',
    status: 'queued',
    currentStep: 'Queued for intake',
    isDemo: input.isDemo ?? false,
    frameworks: [],
    packageManagers: [],
    engines: [],
    findings: [],
    evidence: [],
    correlationGroups: [],
    createdAt: now,
    updatedAt: now,
  };
  getStore().set(record.id, record);
  return record;
}

export function getScanRecord(id: string): ScanRecord | undefined {
  return getStore().get(id);
}

export function updateScanRecord(id: string, patch: Partial<ScanRecord>): ScanRecord | undefined {
  const existing = getStore().get(id);
  if (!existing) return undefined;
  const updated: ScanRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  getStore().set(id, updated);
  return updated;
}

export function listScanRecords(): ScanRecord[] {
  return Array.from(getStore().values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function clearScanStore(): void {
  getStore().clear();
}

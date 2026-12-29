import crypto from 'crypto';
import type { WebsiteScanRecord } from '@/lib/types/website-scan';

const g = globalThis as typeof globalThis & {
  __vibelyticsWebsiteScanStore?: Map<string, WebsiteScanRecord>;
};

function getStore(): Map<string, WebsiteScanRecord> {
  if (!g.__vibelyticsWebsiteScanStore) {
    g.__vibelyticsWebsiteScanStore = new Map<string, WebsiteScanRecord>();
  }
  return g.__vibelyticsWebsiteScanStore;
}

export function createWebsiteScanRecord(input: {
  targetUrl: string;
  hostname: string;
  repoUrl?: string;
  ownerSessionId?: string;
}): WebsiteScanRecord {
  const now = new Date().toISOString();
  const record: WebsiteScanRecord = {
    id: crypto.randomUUID(),
    ownerSessionId: input.ownerSessionId,
    targetUrl: input.targetUrl,
    finalUrl: input.targetUrl,
    hostname: input.hostname,
    repoUrl: input.repoUrl,
    status: 'queued',
    stage: 'validating_target',
    progressPercent: 2,
    stageMessage: 'Validating target URL and DNS destination',
    stageLog: [],
    healthScore: null,
    pagesDiscovered: 0,
    pagesCrawled: 0,
    pagesInspectedInBrowser: 0,
    pages: [],
    engines: [],
    findings: [],
    evidence: [],
    notAssessedChecks: [],
    limitations: [],
    createdAt: now,
    updatedAt: now,
  };
  getStore().set(record.id, record);
  return record;
}

export function getWebsiteScanRecord(id: string): WebsiteScanRecord | undefined {
  return getStore().get(id);
}

export function getWebsiteScanRecordForOwner(
  id: string,
  ownerSessionId: string | undefined,
): WebsiteScanRecord | undefined {
  if (!ownerSessionId) return undefined;
  const record = getStore().get(id);
  if (!record || record.ownerSessionId !== ownerSessionId) return undefined;
  return record;
}

export function sanitizeWebsiteScanForClient(
  record: WebsiteScanRecord,
): Omit<WebsiteScanRecord, 'ownerSessionId'> {
  const { ownerSessionId: _omitted, ...safe } = record;
  void _omitted;
  return safe;
}

export function updateWebsiteScanRecord(
  id: string,
  patch: Partial<WebsiteScanRecord>,
): WebsiteScanRecord | undefined {
  const existing = getStore().get(id);
  if (!existing) return undefined;
  const updated: WebsiteScanRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  getStore().set(id, updated);
  return updated;
}

export function listWebsiteScanRecords(): WebsiteScanRecord[] {
  return Array.from(getStore().values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function listWebsiteScanRecordsForOwner(
  ownerSessionId: string | undefined,
): WebsiteScanRecord[] {
  if (!ownerSessionId) return [];
  return Array.from(getStore().values())
    .filter((record) => record.ownerSessionId === ownerSessionId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function clearWebsiteScanStore(): void {
  getStore().clear();
}

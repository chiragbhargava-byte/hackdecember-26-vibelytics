import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import type { WebsiteScanRecord } from '@/lib/types/website-scan';

const g = globalThis as typeof globalThis & {
  __vibelyticsWebsiteScanStore?: Map<string, WebsiteScanRecord>;
  __vibelyticsStoreWriteChain?: Promise<void>;
};

function getMemoryCache(): Map<string, WebsiteScanRecord> {
  if (!g.__vibelyticsWebsiteScanStore) {
    g.__vibelyticsWebsiteScanStore = new Map<string, WebsiteScanRecord>();
  }
  return g.__vibelyticsWebsiteScanStore;
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

function getScanStoreDir(): string {
  return process.env.SCAN_STORE_DIR ?? path.join(os.tmpdir(), 'vibelytics-scans');
}

function getScanFilePath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(getScanStoreDir(), `${safeId}.json`);
}

function enqueueDiskWrite<T>(fn: () => Promise<T>): Promise<T> {
  const prev = g.__vibelyticsStoreWriteChain ?? Promise.resolve();
  const next = prev.then(fn, fn);
  g.__vibelyticsStoreWriteChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function redisCommand<T = unknown>(args: string[]): Promise<T | null> {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Persistent Redis store error (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { result?: T };
  return data.result ?? null;
}

async function persistRecord(record: WebsiteScanRecord): Promise<void> {
  getMemoryCache().set(record.id, record);

  const redis = getRedisConfig();
  if (redis) {
    const key = `vibelytics:scan:${record.id}`;
    const indexKey = record.ownerSessionId
      ? `vibelytics:owner:${record.ownerSessionId}`
      : 'vibelytics:owner:anonymous';
    await redisCommand(['SET', key, JSON.stringify(record), 'EX', String(60 * 60 * 24 * 7)]);
    await redisCommand(['ZADD', indexKey, String(Date.parse(record.createdAt) || Date.now()), record.id]);
    return;
  }

  await enqueueDiskWrite(async () => {
    const dir = getScanStoreDir();
    await fs.mkdir(dir, { recursive: true });
    const target = getScanFilePath(record.id);
    const tmp = `${target}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(record), 'utf8');
    await fs.rename(tmp, target);
  });
}

async function loadRecordFromBackend(id: string): Promise<WebsiteScanRecord | undefined> {
  const redis = getRedisConfig();
  if (redis) {
    const raw = await redisCommand<string>(['GET', `vibelytics:scan:${id}`]);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as WebsiteScanRecord;
    getMemoryCache().set(parsed.id, parsed);
    return parsed;
  }

  try {
    const raw = await fs.readFile(getScanFilePath(id), 'utf8');
    const parsed = JSON.parse(raw) as WebsiteScanRecord;
    getMemoryCache().set(parsed.id, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

async function loadAllRecordsFromBackend(ownerSessionId?: string): Promise<WebsiteScanRecord[]> {
  const redis = getRedisConfig();
  if (redis && ownerSessionId) {
    const ids = await redisCommand<string[]>([
      'ZREVRANGE',
      `vibelytics:owner:${ownerSessionId}`,
      '0',
      '49',
    ]);
    if (!ids || ids.length === 0) return [];
    const loaded = await Promise.all(ids.map((id) => loadRecordFromBackend(id)));
    return loaded.filter((r): r is WebsiteScanRecord => Boolean(r));
  }

  try {
    const dir = getScanStoreDir();
    const entries = await fs.readdir(dir);
    const jsonFiles = entries.filter((f) => f.endsWith('.json'));
    const loaded = await Promise.all(
      jsonFiles.map(async (file) => {
        try {
          const raw = await fs.readFile(path.join(dir, file), 'utf8');
          const parsed = JSON.parse(raw) as WebsiteScanRecord;
          getMemoryCache().set(parsed.id, parsed);
          return parsed;
        } catch {
          return undefined;
        }
      }),
    );
    return loaded
      .filter((r): r is WebsiteScanRecord => Boolean(r))
      .filter((r) => (ownerSessionId ? r.ownerSessionId === ownerSessionId : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return Array.from(getMemoryCache().values())
      .filter((r) => (ownerSessionId ? r.ownerSessionId === ownerSessionId : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export async function createWebsiteScanRecord(input: {
  targetUrl: string;
  hostname: string;
  repoUrl?: string;
  ownerSessionId?: string;
}): Promise<WebsiteScanRecord> {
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
  await persistRecord(record);
  return record;
}

export async function getWebsiteScanRecord(id: string): Promise<WebsiteScanRecord | undefined> {
  const fromBackend = await loadRecordFromBackend(id);
  if (fromBackend) return fromBackend;
  return getMemoryCache().get(id);
}

export async function getWebsiteScanRecordForOwner(
  id: string,
  ownerSessionId: string | undefined,
): Promise<WebsiteScanRecord | undefined> {
  if (!ownerSessionId) return undefined;
  const record = await getWebsiteScanRecord(id);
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

export async function updateWebsiteScanRecord(
  id: string,
  patch: Partial<WebsiteScanRecord>,
): Promise<WebsiteScanRecord | undefined> {
  const existing = (await getWebsiteScanRecord(id)) ?? getMemoryCache().get(id);
  if (!existing) return undefined;
  const updated: WebsiteScanRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await persistRecord(updated);
  return updated;
}

export async function listWebsiteScanRecords(): Promise<WebsiteScanRecord[]> {
  return loadAllRecordsFromBackend();
}

export async function listWebsiteScanRecordsForOwner(
  ownerSessionId: string | undefined,
): Promise<WebsiteScanRecord[]> {
  if (!ownerSessionId) return [];
  return loadAllRecordsFromBackend(ownerSessionId);
}

export async function clearWebsiteScanStore(): Promise<void> {
  getMemoryCache().clear();
  try {
    const dir = getScanStoreDir();
    const entries = await fs.readdir(dir);
    await Promise.all(
      entries
        .filter((f) => f.endsWith('.json'))
        .map((f) => fs.unlink(path.join(dir, f)).catch(() => undefined)),
    );
  } catch {
    // ignore missing dir
  }
}

export function clearWebsiteScanMemoryCacheOnly(): void {
  getMemoryCache().clear();
}

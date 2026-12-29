import type { ScanSnapshot, ScanSnapshotFile } from '@/lib/types/scan';

export const SNAPSHOT_LIMITS = {
  MAX_REPOSITORY_FILES: 60,
  MAX_FILE_BYTES: 100_000,
  MAX_REPOSITORY_BYTES: 1_500_000,
  CONCURRENCY: 15,
} as const;

const IGNORED_PATH_PREFIXES = [
  'node_modules/',
  '.next/',
  '.git/',
  'dist/',
  'build/',
  'out/',
  'coverage/',
  'vendor/',
  '.venv/',
  '__pycache__/',
];

const IGNORED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.woff', '.woff2',
  '.ttf', '.eot', '.otf', '.pdf', '.zip', '.tar', '.gz', '.mp4', '.mp3',
  '.lock', '.bin', '.exe', '.dll', '.so', '.dylib', '.pyc', '.map',
]);

const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
]);

export function shouldIncludeSnapshotPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  if (IGNORED_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix) || normalized.includes(`/${prefix}`))) {
    return false;
  }
  const baseName = normalized.split('/').pop() ?? '';
  if (IGNORED_FILENAMES.has(baseName)) {
    return false;
  }
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx !== -1) {
    const ext = baseName.slice(dotIdx);
    if (IGNORED_EXTENSIONS.has(ext)) {
      return false;
    }
  }
  return true;
}

interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree' | string;
  size?: number;
  sha: string;
}

export interface FetchSnapshotParams {
  owner: string;
  repo: string;
  ref?: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

async function githubJson<T>(
  url: string,
  fetchImpl: typeof fetch,
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Vibelytics-Scanner/1.0',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetchImpl(url, { headers });
  if (res.status === 404) {
    throw new Error('Repository or ref not found (404). Make sure it is public.');
  }
  if (res.status === 422) {
    throw new Error('Requested branch or commit ref was not found in this repository (422).');
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error('GitHub API rate limit or forbidden access (403/429). Try again later or use the built-in Demo Repo.');
  }
  if (!res.ok) {
    throw new Error(`GitHub API request failed with status ${res.status}.`);
  }
  return (await res.json()) as T;
}

export async function fetchBoundedSnapshot(params: FetchSnapshotParams): Promise<ScanSnapshot> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const token = params.token ?? process.env.GITHUB_TOKEN;
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(params.repo)}`;

  const repoMeta = await githubJson<{ default_branch: string }>(baseUrl, fetchImpl, token);
  const targetRef = params.ref || repoMeta.default_branch || 'main';

  const commitData = await githubJson<{ sha: string }>(
    `${baseUrl}/commits/${encodeURIComponent(targetRef)}`,
    fetchImpl,
    token,
  );
  const commitSha = commitData.sha;

  const treeData = await githubJson<{ truncated?: boolean; tree: GitHubTreeItem[] }>(
    `${baseUrl}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`,
    fetchImpl,
    token,
  );

  const warnings: string[] = [];
  if (treeData.truncated) {
    warnings.push('Repository tree was truncated by GitHub API due to size.');
  }

  const files: ScanSnapshotFile[] = [];
  let totalBytes = 0;
  let skippedFiles = 0;
  let truncated = Boolean(treeData.truncated);

  const priorityScore = (filePath: string): number => {
    const p = filePath.toLowerCase();
    if (p === 'package.json' || p.includes('.env')) return 0;
    if (p.endsWith('.sql') || p.includes('migration') || p.includes('prisma')) return 1;
    if (p.includes('/api/') || p.startsWith('api/') || p.includes('route.')) return 2;
    if (p.startsWith('src/') || p.startsWith('app/') || p.startsWith('server/')) return 3;
    return 4;
  };

  const blobs = treeData.tree
    .filter((item) => item.type === 'blob')
    .sort((a, b) => priorityScore(a.path) - priorityScore(b.path));

  const selectedBlobs: GitHubTreeItem[] = [];
  let plannedBytes = 0;

  for (const item of blobs) {
    const size = item.size ?? 0;
    if (!shouldIncludeSnapshotPath(item.path) || size > SNAPSHOT_LIMITS.MAX_FILE_BYTES) {
      skippedFiles++;
      continue;
    }
    if (
      selectedBlobs.length >= SNAPSHOT_LIMITS.MAX_REPOSITORY_FILES ||
      plannedBytes + size > SNAPSHOT_LIMITS.MAX_REPOSITORY_BYTES
    ) {
      truncated = true;
      skippedFiles++;
      continue;
    }
    selectedBlobs.push(item);
    plannedBytes += size;
  }

  for (let i = 0; i < selectedBlobs.length; i += SNAPSHOT_LIMITS.CONCURRENCY) {
    const batch = selectedBlobs.slice(i, i + SNAPSHOT_LIMITS.CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (item) => {
        try {
          const blob = await githubJson<{ content?: string; encoding?: string }>(
            `${baseUrl}/git/blobs/${encodeURIComponent(item.sha)}`,
            fetchImpl,
            token,
          );
          if (blob.encoding === 'base64' && typeof blob.content === 'string') {
            const decoded = Buffer.from(blob.content.replace(/\n/g, ''), 'base64').toString('utf8');
            if (decoded.includes('\u0000')) {
              return null;
            }
            const byteLen = Buffer.byteLength(decoded, 'utf8');
            return {
              path: item.path,
              content: decoded,
              sizeBytes: byteLen,
              sha: item.sha,
            } satisfies ScanSnapshotFile;
          }
          return null;
        } catch {
          return null;
        }
      }),
    );

    for (const file of results) {
      if (file) {
        files.push(file);
        totalBytes += file.sizeBytes;
      } else {
        skippedFiles++;
      }
    }
  }

  if (truncated) {
    warnings.push(
      `Snapshot bounded to ${files.length} files (${totalBytes} bytes); ${skippedFiles} files skipped.`,
    );
  }

  return {
    owner: params.owner,
    repo: params.repo,
    repoUrl: `https://github.com/${params.owner}/${params.repo}`,
    ref: targetRef,
    commitSha,
    files,
    totalBytes,
    skippedFiles,
    truncated,
    warnings,
    isDemo: false,
  };
}

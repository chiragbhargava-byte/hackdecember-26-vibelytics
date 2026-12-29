import type { ScanSnapshot, ScanSnapshotFile } from '@/lib/types/scan';

export const SNAPSHOT_LIMITS = {
  MAX_REPOSITORY_FILES: 200,
  MAX_FILE_BYTES: 100_000,
  MAX_REPOSITORY_BYTES: 2_000_000,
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

  const blobs = treeData.tree.filter((item) => item.type === 'blob');

  for (const item of blobs) {
    const size = item.size ?? 0;
    if (!shouldIncludeSnapshotPath(item.path) || size > SNAPSHOT_LIMITS.MAX_FILE_BYTES) {
      skippedFiles++;
      continue;
    }
    if (files.length >= SNAPSHOT_LIMITS.MAX_REPOSITORY_FILES || totalBytes + size > SNAPSHOT_LIMITS.MAX_REPOSITORY_BYTES) {
      truncated = true;
      skippedFiles++;
      continue;
    }

    try {
      const blob = await githubJson<{ content?: string; encoding?: string }>(
        `${baseUrl}/git/blobs/${encodeURIComponent(item.sha)}`,
        fetchImpl,
        token,
      );
      if (blob.encoding === 'base64' && typeof blob.content === 'string') {
        const decoded = Buffer.from(blob.content.replace(/\n/g, ''), 'base64').toString('utf8');
        if (decoded.includes('\u0000')) {
          skippedFiles++;
          continue;
        }
        const byteLen = Buffer.byteLength(decoded, 'utf8');
        files.push({
          path: item.path,
          content: decoded,
          sizeBytes: byteLen,
          sha: item.sha,
        });
        totalBytes += byteLen;
      } else {
        skippedFiles++;
      }
    } catch {
      skippedFiles++;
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

import { describe, it, expect, vi } from 'vitest';
import { fetchBoundedSnapshot, SNAPSHOT_LIMITS } from '@/lib/github/snapshot';

describe('fetchBoundedSnapshot', () => {
  it('resolves default branch to pinned commit SHA and skips ignored/oversized files', async () => {
    const mockFetch = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith('/repos/acme/demo')) {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      if (url.includes('/commits/main')) {
        return new Response(JSON.stringify({ sha: 'deadbeef1234567890' }), { status: 200 });
      }
      if (url.includes('/git/trees/deadbeef1234567890')) {
        return new Response(
          JSON.stringify({
            truncated: false,
            tree: [
              { path: 'src/app/page.tsx', type: 'blob', size: 120, sha: 's1' },
              { path: 'node_modules/pkg/index.js', type: 'blob', size: 50, sha: 's2' },
              { path: 'public/logo.png', type: 'blob', size: 200, sha: 's3' },
              { path: 'src/huge.ts', type: 'blob', size: SNAPSHOT_LIMITS.MAX_FILE_BYTES + 10, sha: 's4' },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/git/blobs/s1')) {
        const content = Buffer.from('export default function Page() { return null; }').toString('base64');
        return new Response(JSON.stringify({ content, encoding: 'base64' }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    });

    const snapshot = await fetchBoundedSnapshot({
      owner: 'acme',
      repo: 'demo',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(snapshot.commitSha).toBe('deadbeef1234567890');
    expect(snapshot.ref).toBe('main');
    expect(snapshot.files).toHaveLength(1);
    expect(snapshot.files[0].path).toBe('src/app/page.tsx');
    expect(snapshot.skippedFiles).toBe(3);
  });

  it('throws a clean error on 403 rate limit or 404 missing repo', async () => {
    const rateLimitedFetch = vi.fn(async () => new Response('rate limit', { status: 403 }));
    await expect(
      fetchBoundedSnapshot({
        owner: 'acme',
        repo: 'demo',
        fetchImpl: rateLimitedFetch as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/rate limit|forbidden/i);

    const notFoundFetch = vi.fn(async () => new Response('not found', { status: 404 }));
    await expect(
      fetchBoundedSnapshot({
        owner: 'acme',
        repo: 'missing',
        fetchImpl: notFoundFetch as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/not found/i);
  });
});

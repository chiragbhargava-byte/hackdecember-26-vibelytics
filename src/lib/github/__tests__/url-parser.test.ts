import { describe, it, expect } from 'vitest';
import { parseGitHubRepoUrl } from '@/lib/github/url-parser';

describe('parseGitHubRepoUrl', () => {
  it('parses standard GitHub repository URLs and strips .git', () => {
    expect(parseGitHubRepoUrl('https://github.com/vercel/next.js')).toEqual({
      ok: true,
      owner: 'vercel',
      repo: 'next.js',
      canonicalUrl: 'https://github.com/vercel/next.js',
    });

    expect(parseGitHubRepoUrl('https://github.com/acme/demo-app.git')).toEqual({
      ok: true,
      owner: 'acme',
      repo: 'demo-app',
      canonicalUrl: 'https://github.com/acme/demo-app',
    });
  });

  it('extracts optional branch ref from /tree/<ref>', () => {
    expect(parseGitHubRepoUrl('https://github.com/acme/demo-app/tree/feature-x')).toEqual({
      ok: true,
      owner: 'acme',
      repo: 'demo-app',
      ref: 'feature-x',
      canonicalUrl: 'https://github.com/acme/demo-app',
    });
  });

  it('rejects non-GitHub hosts, http URLs, embedded credentials, and malformed paths', () => {
    expect(parseGitHubRepoUrl('http://github.com/acme/demo').ok).toBe(false);
    expect(parseGitHubRepoUrl('https://gitlab.com/acme/demo').ok).toBe(false);
    expect(parseGitHubRepoUrl('https://user:pass@github.com/acme/demo').ok).toBe(false);
    expect(parseGitHubRepoUrl('https://github.com/acme').ok).toBe(false);
    expect(parseGitHubRepoUrl('not-a-url').ok).toBe(false);
  });
});

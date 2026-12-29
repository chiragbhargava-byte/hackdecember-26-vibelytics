export type ParsedGitHubRepo =
  | {
      ok: true;
      owner: string;
      repo: string;
      ref?: string;
      canonicalUrl: string;
    }
  | {
      ok: false;
      error: string;
    };

const VALID_SEGMENT = /^[a-zA-Z0-9._-]+$/;

export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Repository URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Expected https://github.com/<owner>/<repo>.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only https:// GitHub repository URLs are supported.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials in repository URLs are not permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return { ok: false, error: 'Only public github.com repositories are supported.' };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return { ok: false, error: 'URL must include both owner and repository name.' };
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (!VALID_SEGMENT.test(owner) || !VALID_SEGMENT.test(repo) || !repo) {
    return { ok: false, error: 'Repository owner or name contains invalid characters.' };
  }

  let ref: string | undefined;
  if (segments.length >= 4 && segments[2] === 'tree') {
    ref = segments.slice(3).join('/');
  }

  return {
    ok: true,
    owner,
    repo,
    ...(ref ? { ref } : {}),
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}

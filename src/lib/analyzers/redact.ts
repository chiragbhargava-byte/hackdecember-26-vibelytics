const TOKEN_PATTERNS: Array<[RegExp, string]> = [
  [/\b(sk|pk|whsec|ghp|gho|glpat|xoxb|AIza)[a-zA-Z0-9_\-]{8,}\b/g, '$1_[REDACTED]'],
  [/([a-zA-Z]+:\/\/[^:\s/]+:)([^@\s/]+)(@)/g, '$1[REDACTED]$3'],
  [/((?:SECRET|TOKEN|PASSWORD|PASS|API_KEY|PRIVATE_KEY|WEBHOOK_SECRET)[A-Z0-9_]*\s*[:=]\s*['"`]?)([^\s'"`;]{6,})(['"`]?)/gi, '$1[REDACTED]$3'],
];

export function redactSecrets(text: string): string {
  let result = text;
  for (const [pattern, replacement] of TOKEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export function getLineExcerpt(content: string, lineNumber: number, context = 1): {
  lineStart: number;
  lineEnd: number;
  excerpt: string;
} {
  const lines = content.split(/\r?\n/);
  const start = Math.max(1, lineNumber - context);
  const end = Math.min(lines.length, lineNumber + context);
  const slice = lines
    .slice(start - 1, end)
    .map((line, idx) => `${start + idx}: ${redactSecrets(line)}`)
    .join('\n');
  return { lineStart: start, lineEnd: end, excerpt: slice };
}

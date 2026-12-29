import type { EngineResult, Evidence, Finding, ScanSnapshot } from '@/lib/types/scan';
import { getLineExcerpt } from '@/lib/analyzers/redact';

export interface SecretsOutput {
  findings: Finding[];
  evidence: Evidence[];
  engine: EngineResult;
}

const CLIENT_SECRET_ENV_RE = /\b(NEXT_PUBLIC_|VITE_|REACT_APP_)[A-Z0-9_]*(SECRET|PRIVATE|TOKEN|PASSWORD|KEY)\b/;
const HARDCODED_SECRET_RE = /(sk_live_|sk_test_|whsec_|ghp_|gho_|AIza)[a-zA-Z0-9_\-]{10,}/;
const SECRET_ASSIGNMENT_RE = /\b([a-zA-Z0-9_]*(?:secret|token|password|api_key|apikey)[a-zA-Z0-9_]*)\s*[:=]\s*['"`]([^'"`]{12,})['"`]/i;

export function runSecretsAnalyzer(scanId: string, snapshot: ScanSnapshot): SecretsOutput {
  const started = Date.now();
  const findings: Finding[] = [];
  const evidence: Evidence[] = [];
  const now = new Date().toISOString();

  let counter = 0;

  for (const file of snapshot.files) {
    const lines = file.content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const clientEnvMatch = line.match(CLIENT_SECRET_ENV_RE);
      const tokenMatch = line.match(HARDCODED_SECRET_RE);
      const assignMatch = line.match(SECRET_ASSIGNMENT_RE);

      if (clientEnvMatch) {
        counter++;
        const evId = `ev-sec-${counter}`;
        const fId = `find-sec-${counter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, lineNum);

        evidence.push({
          id: evId,
          scanId,
          type: 'env_exposure',
          source: 'secrets-analyzer',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          metadata: { variable: clientEnvMatch[0] },
          timestamp: now,
        });

        findings.push({
          id: fId,
          scanId,
          engine: 'secrets',
          engineVersion: '1.0.0',
          ruleId: 'SEC-CLIENT-ENV-EXPOSURE',
          category: 'secrets',
          title: `Sensitive environment variable exposed to client bundle (${clientEnvMatch[0]})`,
          description: `The variable ${clientEnvMatch[0]} uses a client-exposed prefix (${clientEnvMatch[1]}) combined with a secret-like suffix, which embeds its value into browser-visible JavaScript.`,
          severity: 'high',
          confidence: 'high',
          status: 'confirmed',
          evidenceIds: [evId],
          recommendation: `Rename ${clientEnvMatch[0]} without the ${clientEnvMatch[1]} prefix and read it only in server-side route handlers or server actions.`,
          filePath: file.path,
          lineStart,
          lineEnd,
          timestamp: now,
        });
      } else if (tokenMatch || (assignMatch && !file.path.endsWith('.md'))) {
        const isExample = file.path.includes('.env.example') || line.toLowerCase().includes('example');
        counter++;
        const evId = `ev-sec-${counter}`;
        const fId = `find-sec-${counter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, lineNum);

        evidence.push({
          id: evId,
          scanId,
          type: 'code_excerpt',
          source: 'secrets-analyzer',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          timestamp: now,
        });

        findings.push({
          id: fId,
          scanId,
          engine: 'secrets',
          engineVersion: '1.0.0',
          ruleId: 'SEC-HARDCODED-SECRET',
          category: 'secrets',
          title: `Hardcoded secret-like credential in ${file.path}`,
          description: `Detected a secret-like literal or assignment in ${file.path} at line ${lineNum}. Value has been redacted in all stored evidence.`,
          severity: isExample ? 'medium' : 'critical',
          confidence: tokenMatch ? 'high' : 'medium',
          status: tokenMatch ? 'confirmed' : 'candidate',
          evidenceIds: [evId],
          recommendation: 'Remove the literal secret from source control, rotate the credential if real, and load it from a server-side environment variable.',
          filePath: file.path,
          lineStart,
          lineEnd,
          timestamp: now,
        });
      }
    });
  }

  return {
    findings,
    evidence,
    engine: {
      engine: 'secrets',
      version: '1.0.0',
      status: 'completed',
      durationMs: Math.max(1, Date.now() - started),
      findingsCount: findings.length,
      limitations: ['Static regex pattern matching; encrypted or runtime-injected secrets are not inspected.'],
    },
  };
}

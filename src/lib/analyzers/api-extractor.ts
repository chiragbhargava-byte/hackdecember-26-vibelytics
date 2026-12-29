import type { EngineResult, Evidence, Finding, ScanSnapshot } from '@/lib/types/scan';
import { getLineExcerpt } from '@/lib/analyzers/redact';

export interface FrontendApiCall {
  method: string;
  path: string;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
}

export interface BackendRouteDecl {
  method: string;
  path: string;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  evidenceId: string;
  handlerContent: string;
}

export interface ApiSurfaceOutput {
  frontendCalls: FrontendApiCall[];
  backendRoutes: BackendRouteDecl[];
  findings: Finding[];
  evidence: Evidence[];
  engine: EngineResult;
}

export function normalizeApiPath(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0].trim();
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

function inferNextAppApiRoutePath(filePath: string): string | null {
  const normalized = filePath.replace(/\\/g, '/');
  const match = normalized.match(/(?:^|\/)app\/(api\/.+)\/route\.(ts|tsx|js|jsx)$/);
  if (!match) return null;
  const routeSegment = match[1].replace(/\[([^\]]+)\]/g, ':$1');
  return `/${routeSegment}`;
}

export function extractApiSurface(scanId: string, snapshot: ScanSnapshot): ApiSurfaceOutput {
  const started = Date.now();
  const frontendCalls: FrontendApiCall[] = [];
  const backendRoutes: BackendRouteDecl[] = [];
  const evidence: Evidence[] = [];
  const now = new Date().toISOString();
  let evCounter = 0;

  for (const file of snapshot.files) {
    const normalizedPath = file.path.replace(/\\/g, '/');
    const isCodeFile = /\.(ts|tsx|js|jsx)$/.test(normalizedPath);
    if (!isCodeFile) continue;

    const lines = file.content.split(/\r?\n/);

    // 1. Next.js App Router backend route declarations
    const nextRoutePath = inferNextAppApiRoutePath(normalizedPath);
    if (nextRoutePath) {
      lines.forEach((line, idx) => {
        const match = line.match(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/);
        if (match) {
          evCounter++;
          const evId = `ev-route-${evCounter}`;
          const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, idx + 1, 2);
          evidence.push({
            id: evId,
            scanId,
            type: 'route_decl',
            source: 'api-extractor',
            filePath: file.path,
            lineStart,
            lineEnd,
            excerpt,
            commitSha: snapshot.commitSha,
            metadata: { method: match[1], path: nextRoutePath },
            timestamp: now,
          });
          backendRoutes.push({
            method: match[1],
            path: normalizeApiPath(nextRoutePath),
            filePath: file.path,
            lineStart,
            lineEnd,
            evidenceId: evId,
            handlerContent: file.content,
          });
        }
      });
      continue;
    }

    // 2. Express / Fastify style route declarations
    lines.forEach((line, idx) => {
      const expressMatch = line.match(/\b(?:app|router|fastify)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/i);
      if (expressMatch) {
        const method = expressMatch[1].toUpperCase();
        const routePath = normalizeApiPath(expressMatch[2]);
        evCounter++;
        const evId = `ev-route-${evCounter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, idx + 1, 2);
        evidence.push({
          id: evId,
          scanId,
          type: 'route_decl',
          source: 'api-extractor',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          metadata: { method, path: routePath },
          timestamp: now,
        });
        backendRoutes.push({
          method,
          path: routePath,
          filePath: file.path,
          lineStart,
          lineEnd,
          evidenceId: evId,
          handlerContent: file.content,
        });
      }
    });

    // 3. Frontend fetch() and axios calls
    lines.forEach((line, idx) => {
      const fetchMatch = line.match(/\bfetch\s*\(\s*['"`](\/api\/[^'"`]+)['"`]/);
      const axiosMatch = line.match(/\baxios\.(get|post|put|patch|delete)\s*\(\s*['"`](\/api\/[^'"`]+)['"`]/i);

      if (fetchMatch) {
        const block = lines.slice(idx, Math.min(lines.length, idx + 5)).join('\n');
        const methodMatch = block.match(/method\s*:\s*['"`](GET|POST|PUT|PATCH|DELETE)['"`]/i);
        const method = (methodMatch?.[1] ?? 'GET').toUpperCase();
        const apiPath = normalizeApiPath(fetchMatch[1]);
        evCounter++;
        const evId = `ev-call-${evCounter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, idx + 1, 2);

        evidence.push({
          id: evId,
          scanId,
          type: 'api_call',
          source: 'api-extractor',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          metadata: { method, path: apiPath },
          timestamp: now,
        });
        frontendCalls.push({
          method,
          path: apiPath,
          filePath: file.path,
          lineStart,
          lineEnd,
          evidenceId: evId,
        });
      } else if (axiosMatch) {
        const method = axiosMatch[1].toUpperCase();
        const apiPath = normalizeApiPath(axiosMatch[2]);
        evCounter++;
        const evId = `ev-call-${evCounter}`;
        const { lineStart, lineEnd, excerpt } = getLineExcerpt(file.content, idx + 1, 2);

        evidence.push({
          id: evId,
          scanId,
          type: 'api_call',
          source: 'api-extractor',
          filePath: file.path,
          lineStart,
          lineEnd,
          excerpt,
          commitSha: snapshot.commitSha,
          metadata: { method, path: apiPath },
          timestamp: now,
        });
        frontendCalls.push({
          method,
          path: apiPath,
          filePath: file.path,
          lineStart,
          lineEnd,
          evidenceId: evId,
        });
      }
    });
  }

  return {
    frontendCalls,
    backendRoutes,
    findings: [],
    evidence,
    engine: {
      engine: 'api-extractor',
      version: '1.0.0',
      status: 'completed',
      durationMs: Math.max(1, Date.now() - started),
      findingsCount: 0,
      limitations: ['Extracts static literal /api/* paths in fetch/axios and Next.js App Router or Express-style handlers.'],
    },
  };
}

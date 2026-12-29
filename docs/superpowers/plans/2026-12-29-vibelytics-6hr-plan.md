# Vibelytics 6-Hour MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Vibelytics 6-hour MVP — a single Next.js + TypeScript web app that ingests public GitHub repositories at a pinned commit SHA, runs deterministic analyzers, correlates frontend/backend/SQL evidence, explains findings with Gemma 4 (with deterministic fallback), and renders all 6 Kagi-styled Stitch views.

**Architecture:** Single Next.js App Router application (`src/app/`) with server-side TypeScript modules (`src/lib/`) for GitHub intake, deterministic analyzers, cross-layer correlation, Gemma 4 validation/fallback, and an in-memory scan store + built-in demo fixture. No external database, Redis, or separate Python worker.

**Tech Stack:** Next.js 15+ (App Router), TypeScript, Tailwind CSS, Vitest, GitHub REST API, Gemma 4 (OpenAI-compatible / Gemini REST adapter).

**Spec:** [2026-12-29-vibelytics-6hr-design.md](file:///d:/hackdecember'26/docs/superpowers/specs/2026-12-29-vibelytics-6hr-design.md)

## Global Constraints

- Treat all repository source, comments, and READMEs as untrusted data; never execute repo code, installs, or scripts.
- Enforce snapshot bounds: `MAX_REPOSITORY_FILES = 200`, `MAX_FILE_BYTES = 100_000`, `MAX_REPOSITORY_BYTES = 2_000_000`, `SCAN_TIMEOUT_MS = 30_000`.
- Redact all secret-like values before storing findings, logging, or sending packets to Gemma 4.
- Never fabricate file paths, line numbers, evidence IDs, or scores for untested dimensions (`checked` | `partial` | `not_assessed`).
- Gemma 4 must only cite `findingId` and `evidenceId` values present in the supplied packet; invalid or failed AI responses must fall back cleanly to deterministic summaries.
- UI must follow Kagi design tokens (`#FFFFFF`, `#18181A`, `#6C5EDC`, `#FAFAFB`, `#F5F5F5`, `#E6F4DC`, `#E6E6E8`, `Plus Jakarta Sans` + `Inter`, pill controls, flat tonal surfaces).

## Review Focus

- Malformed, non-GitHub, or credentialed URLs (`https://user:pass@github.com/...`, `localhost`, `.git` suffix variants) must be cleanly rejected or normalized without SSRF.
- GitHub API 403/404/429 rate limits, empty repos, and oversized/binary files must produce graceful partial/error states rather than unhandled crashes.
- Secret values in findings, evidence excerpts, and AI packets must be redacted (`sk_live_***` / `[REDACTED]`) with zero raw leakage.
- Ambiguous frontend/backend route matches or incomplete SQL migrations must remain `candidate` / hypothesis rather than `confirmed` findings.
- Gemma 4 responses containing unknown `evidenceId` / `findingId` values, malformed JSON, or timeouts must be rejected and replaced with deterministic fallback text.

---

### Task 1: Project Scaffold, Git/GitHub Setup & Shared Contracts

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `tailwind.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/lib/types/scan.ts`
- Create: `src/lib/store/scan-store.ts`
- Test: `src/lib/types/__tests__/scan-store.test.ts`

**Interfaces:**
- Produces (`src/lib/types/scan.ts`): `Severity`, `Confidence`, `FindingStatus`, `CoverageState`, `Evidence`, `Finding`, `CorrelationGroup`, `EngineResult`, `AiExplanation`, `ScanRecord`, `ScanSnapshotFile`, `ScanSnapshot`
- Produces (`src/lib/store/scan-store.ts`): `createScanRecord(input)`, `getScanRecord(id)`, `updateScanRecord(id, patch)`, `listScanRecords()`

- [ ] **Step 1: Initialize Next.js + TypeScript + Tailwind + Vitest in `d:\hackdecember'26` and initialize Git**
  - Configure `tailwind.config.ts` with exact Kagi tokens from `kagi_design_system.md`.
  - Add `vitest` and `@vitejs/plugin-react` (or node environment for `src/lib/**/__tests__/*.test.ts`) and `"test": "vitest run"` script.
- [ ] **Step 2: Write failing test for `scan-store.ts`**
  - Test `createScanRecord` returns a `ScanRecord` with `status: 'queued'` and `getScanRecord(id)` retrieves it; `updateScanRecord` merges updates.
- [ ] **Step 3: Run `npm test` to verify it fails**
- [ ] **Step 4: Implement `src/lib/types/scan.ts` and `src/lib/store/scan-store.ts`**
  - Include all shared contract types (`Finding`, `Evidence`, `CorrelationGroup`, `EngineResult`, `AiExplanation`, `CoverageSummary`, `ScanRecord`, `ScanSnapshot`).
  - Use a `globalThis`-backed `Map<string, ScanRecord>` in `scan-store.ts` so Next.js dev hot-reloads preserve scan state.
- [ ] **Step 5: Run `npm test` to verify it passes**
- [ ] **Step 6: Commit & create/push initial `hackdecember-26-vibelytics` GitHub repo**

---

### Task 2: GitHub URL Validation, Commit Pinning & Bounded Snapshot Intake

**Files:**
- Create: `src/lib/github/url-parser.ts`
- Create: `src/lib/github/snapshot.ts`
- Create: `src/lib/fixtures/demo-repo.ts`
- Test: `src/lib/github/__tests__/url-parser.test.ts`
- Test: `src/lib/github/__tests__/snapshot.test.ts`

**Interfaces:**
- Consumes: `ScanSnapshot`, `ScanSnapshotFile` from `src/lib/types/scan.ts`
- Produces (`src/lib/github/url-parser.ts`): `parseGitHubRepoUrl(rawUrl: string): { ok: true; owner: string; repo: string; ref?: string } | { ok: false; error: string }`
- Produces (`src/lib/github/snapshot.ts`): `fetchBoundedSnapshot(params: { owner: string; repo: string; ref?: string; token?: string }): Promise<ScanSnapshot>`
- Produces (`src/lib/fixtures/demo-repo.ts`): `DEMO_REPO_URL`, `getDemoRepoSnapshot(): ScanSnapshot`

- [ ] **Step 1: Write failing tests in `url-parser.test.ts` and `snapshot.test.ts`**
  - Test valid `https://github.com/owner/repo`, `.git` suffix, `/tree/main` ref.
  - Test rejection of non-GitHub hosts, `http://`, embedded credentials (`user:pass@github.com`), missing repo segment.
  - Test `fetchBoundedSnapshot` (with mocked `fetch`) pins commit SHA, skips `node_modules/`/`.next/`/binaries, enforces `MAX_REPOSITORY_FILES`, `MAX_FILE_BYTES`, `MAX_REPOSITORY_BYTES`, and handles 404/403 rate-limit errors cleanly.
- [ ] **Step 2: Run `npm test` to verify tests fail**
- [ ] **Step 3: Implement `url-parser.ts`, `snapshot.ts`, and `demo-repo.ts`**
  - `demo-repo.ts` provides a realistic, deterministic, seeded Next.js + SQL app snapshot containing: (a) a frontend `fetch('/api/profile')` vs backend `POST /api/user/profile` mismatch, (b) a backend SQL query referencing `display_name` while migration defines `name`, and (c) a redacted `NEXT_PUBLIC_STRIPE_SECRET` / secret-like assignment.
- [ ] **Step 4: Run `npm test` to verify tests pass**
- [ ] **Step 5: Commit**

---

### Task 3: Deterministic Analyzers (Secrets, Frontend APIs, Backend Routes, SQL Migrations)

**Files:**
- Create: `src/lib/analyzers/discovery.ts`
- Create: `src/lib/analyzers/secrets.ts`
- Create: `src/lib/analyzers/api-extractor.ts`
- Create: `src/lib/analyzers/sql-migrations.ts`
- Create: `src/lib/analyzers/redact.ts`
- Test: `src/lib/analyzers/__tests__/analyzers.test.ts`

**Interfaces:**
- Consumes: `ScanSnapshot`, `Finding`, `Evidence`, `EngineResult` from `src/lib/types/scan.ts`
- Produces:
  - `redactSecrets(text: string): string`
  - `runDiscovery(snapshot: ScanSnapshot): { frameworks: string[]; packageManagers: string[]; engine: EngineResult }`
  - `runSecretsAnalyzer(snapshot: ScanSnapshot): { findings: Finding[]; evidence: Evidence[]; engine: EngineResult }`
  - `extractApiSurface(snapshot: ScanSnapshot): { frontendCalls: FrontendApiCall[]; backendRoutes: BackendRouteDecl[]; findings: Finding[]; evidence: Evidence[]; engine: EngineResult }`
  - `analyzeSqlMigrations(snapshot: ScanSnapshot): { tables: SqlTableDecl[]; sqlRefs: SqlColumnRef[]; findings: Finding[]; evidence: Evidence[]; engine: EngineResult }`

- [ ] **Step 1: Write failing tests in `analyzers.test.ts`**
  - Verify `redactSecrets` masks API keys/tokens/passwords so raw secret values never appear in output.
  - Verify `runSecretsAnalyzer` detects `NEXT_PUBLIC_*` secret-like names and hardcoded key patterns with redacted excerpts and exact line numbers.
  - Verify `extractApiSurface` extracts `fetch('/api/...')` / `axios.post(...)` and Next.js App Router `export async function POST` / Express `app.post('/api/...', ...)` routes with file paths and line ranges.
  - Verify `analyzeSqlMigrations` parses `CREATE TABLE users (id ..., name ...)` and literal SQL column references (`INSERT INTO users (display_name)` / `SELECT display_name FROM users`).
- [ ] **Step 2: Run `npm test` to verify tests fail**
- [ ] **Step 3: Implement `redact.ts`, `discovery.ts`, `secrets.ts`, `api-extractor.ts`, and `sql-migrations.ts`**
- [ ] **Step 4: Run `npm test` to verify tests pass**
- [ ] **Step 5: Commit**

---

### Task 4: Cross-Layer Correlation Engine & Coverage Scoring

**Files:**
- Create: `src/lib/correlation/correlator.ts`
- Create: `src/lib/reporting/coverage.ts`
- Test: `src/lib/correlation/__tests__/correlator.test.ts`

**Interfaces:**
- Consumes: `FrontendApiCall`, `BackendRouteDecl` from `api-extractor.ts`; `SqlTableDecl`, `SqlColumnRef` from `sql-migrations.ts`; `Finding`, `Evidence`, `CorrelationGroup` from `src/lib/types/scan.ts`
- Produces (`src/lib/correlation/correlator.ts`): `correlateCrossLayer(input): { findings: Finding[]; correlationGroups: CorrelationGroup[] }`
- Produces (`src/lib/reporting/coverage.ts`): `computeCoverageAndScores(engines: EngineResult[], findings: Finding[]): CoverageSummary`

- [ ] **Step 1: Write failing tests in `correlator.test.ts`**
  - Test route mismatch detection (frontend `POST /api/profile` with no matching backend route -> `confirmed` or `candidate` mismatch finding with evidence IDs).
  - Test matched route -> backend handler SQL column `display_name` vs migration `users.name` -> produces a `CorrelationGroup` linking frontend call evidence, backend route evidence, and migration column evidence.
  - Test ambiguous matches stay `candidate` and untested engines produce `not_assessed` rather than 100%.
- [ ] **Step 2: Run `npm test` to verify tests fail**
- [ ] **Step 3: Implement `correlator.ts` and `coverage.ts`**
- [ ] **Step 4: Run `npm test` to verify tests pass**
- [ ] **Step 5: Commit**

---

### Task 5: Gemma 4 Evidence-Grounded Explainer, Validation & Deterministic Fallback

**Files:**
- Create: `src/lib/ai/gemma-explainer.ts`
- Test: `src/lib/ai/__tests__/gemma-explainer.test.ts`

**Interfaces:**
- Consumes: `Finding`, `Evidence`, `CorrelationGroup`, `CoverageSummary`, `AiExplanation` from `src/lib/types/scan.ts`; `redactSecrets` from `src/lib/analyzers/redact.ts`
- Produces: `generateAiExplanation(packet: AiEvidencePacket, options?: { timeoutMs?: number }): Promise<AiExplanation>`

- [ ] **Step 1: Write failing tests in `gemma-explainer.test.ts`**
  - Test valid Gemma 4 JSON response citing known `findingId` and `evidenceId` returns `source: 'gemma4'` with validated fields.
  - Test response citing an unknown `evidenceId` or malformed JSON is rejected and returns `source: 'deterministic_fallback'`.
  - Test missing `GEMMA_API_KEY` or fetch timeout returns `source: 'deterministic_fallback'` without throwing.
- [ ] **Step 2: Run `npm test` to verify tests fail**
- [ ] **Step 3: Implement `gemma-explainer.ts`**
  - Supports `GEMMA_API_BASE_URL` + `GEMMA_API_KEY` + `GEMMA_MODEL` (OpenAI-compatible chat completions or Gemini `generateContent` endpoint), enforces `GEMMA_TIMEOUT_SECONDS` (default 20s), validates JSON schema and all cited IDs against packet IDs, and provides rich deterministic fallback explanations.
- [ ] **Step 4: Run `npm test` to verify tests pass**
- [ ] **Step 5: Commit**

---

### Task 6: Scan Orchestrator & Next.js API Routes

**Files:**
- Create: `src/lib/orchestrator/run-scan.ts`
- Create: `src/app/api/scans/route.ts`
- Create: `src/app/api/scans/[id]/route.ts`
- Create: `src/app/api/scans/[id]/report/route.ts`
- Test: `src/lib/orchestrator/__tests__/run-scan.test.ts`

**Interfaces:**
- Consumes: `parseGitHubRepoUrl`, `fetchBoundedSnapshot`, `getDemoRepoSnapshot`, all analyzers, `correlateCrossLayer`, `computeCoverageAndScores`, `generateAiExplanation`, `scan-store.ts`
- Produces:
  - `startScan(repoUrl: string, options?: { ref?: string; isDemo?: boolean }): Promise<ScanRecord>`
  - `POST /api/scans` -> `{ scanId, status }`
  - `GET /api/scans/[id]` -> `ScanRecord` (progress & engine states)
  - `GET /api/scans/[id]/report` -> full report payload

- [ ] **Step 1: Write failing test in `run-scan.test.ts`**
  - Test `startScan(DEMO_REPO_URL, { isDemo: true })` runs end-to-end, pins commit SHA, produces >= 3 deterministic findings, >= 1 `CorrelationGroup`, `AiExplanation` (fallback when no key), and `status: 'completed'`.
- [ ] **Step 2: Run `npm test` to verify test fails**
- [ ] **Step 3: Implement `run-scan.ts` and the 3 API route handlers**
- [ ] **Step 4: Run `npm test` to verify test passes**
- [ ] **Step 5: Commit**

---

### Task 7: Kagi-Styled Stitch UI (Landing, Scanner, Progress, Report, Evidence Inspector, Fix View)

**Files:**
- Create: `src/components/KagiHeader.tsx`
- Create: `src/components/SeverityBadge.tsx`
- Create: `src/app/page.tsx` (Screen 0: Landing)
- Create: `src/app/scan/page.tsx` (Screen 1: Scanner Intake)
- Create: `src/app/scan/[id]/page.tsx` (Screen 2: Scan Progress)
- Create: `src/app/report/[id]/page.tsx` (Screen 3: Audit Report)
- Create: `src/app/report/[id]/evidence/page.tsx` (Screen 4: Evidence Inspector)
- Create: `src/app/report/[id]/finding/[findingId]/page.tsx` (Screen 5: Bug Report & Fix View)

**Interfaces:**
- Consumes: `POST /api/scans`, `GET /api/scans/[id]`, `GET /api/scans/[id]/report`, `DEMO_REPO_URL`

- [ ] **Step 1: Read the 6 Stitch `code.html` files to match layout, sections, copy, and Kagi styling**
- [ ] **Step 2: Build shared `KagiHeader.tsx` and `SeverityBadge.tsx` + update `layout.tsx` & `globals.css` with Google Fonts (`Plus Jakarta Sans`, `Inter`, `Material Symbols Outlined`) and Kagi tokens**
- [ ] **Step 3: Implement Screen 0 (`/`) and Screen 1 (`/scan`)**
  - Include one-click "Run Demo Repo Scan" and "View Sample Report" actions alongside the public GitHub URL input.
- [ ] **Step 4: Implement Screen 2 (`/scan/[id]`)**
  - Polls `GET /api/scans/[id]`, displays pinned commit SHA, engine status cards, and auto-navigates to `/report/[id]` on completion.
- [ ] **Step 5: Implement Screen 3 (`/report/[id]`), Screen 4 (`/report/[id]/evidence`), and Screen 5 (`/report/[id]/finding/[findingId]`)**
  - Show Gemma 4 explanation + fallback indicator, findings grouped by severity, correlation chain visualization, exact file/line evidence excerpts, coverage (`checked` / `partial` / `not_assessed`), and verification steps.
- [ ] **Step 6: Verify build (`npm run build`) and all tests (`npm test`) pass**
- [ ] **Step 7: Commit and push all updates to `hackdecember-26-vibelytics` on GitHub**

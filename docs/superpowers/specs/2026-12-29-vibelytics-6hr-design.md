# Vibelytics (6-Hour Hackathon MVP) — Design Document

**Date:** 2026-12-29  
**Target Repo:** `hackdecember-26-vibelytics`  
**Source Specs:** `PRD_6_HOUR.md` (primary 6-hour scope) + `TECHNICAL_ARCHITECTURE.md` (evidence, safety, correlation, and Gemma 4 contracts)  
**Design System:** Kagi Design System (`kagi_design_system.md`) + Stitch Kagi screens (`0`–`5`)

## 1. Intent & Why

AI-built and fast-moving web apps often ship with disconnected layers: frontend requests that miss backend routes, handlers that query columns missing from migrations, and accidental secret/env exposure. Vibelytics is an evidence-first code intelligence tool that inspects a public GitHub repository at a pinned commit SHA, runs deterministic analyzers, connects cross-layer evidence, and uses Gemma 4 strictly as an explanation layer.

**Core principle:** deterministic tools discover; explicit rules connect; Gemma 4 explains; evidence proves.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Submit a public GitHub repository URL, validate it, resolve its default branch to an immutable commit SHA, and fetch a bounded source snapshot.
- Run at least 4 deterministic analyzers producing normalized findings with inspectable file/line evidence:
  1. Secret-like assignments & exposed client env vars (`NEXT_PUBLIC_*`, `VITE_*`), with values redacted.
  2. Frontend API request path & HTTP method extraction (`fetch`, `axios`).
  3. Backend route path & HTTP method extraction (Next.js App Router `route.ts`, Express/Fastify-style routes).
  4. Simple SQL migration `CREATE TABLE` / `ALTER TABLE` column declarations and literal SQL/query field references.
- Correlate frontend API requests → backend route handlers → SQL migration columns into explicit `CorrelationGroup` records.
- Send a compact, redacted evidence packet to Gemma 4, validate structured JSON output against supplied evidence/finding IDs, and fall back to deterministic summaries if AI is unavailable or invalid.
- Render all 6 Stitch Kagi-styled views (Landing, Scanner, Scan Progress, Audit Report, Evidence Inspector, Bug Report & Fix View) with explicit `checked` / `partial` / `not_assessed` coverage states.
- Include a built-in seeded demo fixture/repo for zero-network fallback and live demo reliability.

### Non-Goals
- Private repository OAuth / GitHub App installation flows.
- User accounts, Supabase Postgres/Storage, Redis, or separate Python worker services.
- Executing untrusted repository code (`npm install`, builds, migrations, tests).
- Playwright / Lighthouse runtime URL scanning (P1 only, after P0 is complete and verified).

### Anti-Goals
- Never fabricate file paths, line numbers, vulnerabilities, or scores for untested dimensions.
- Never let Gemma 4 invent evidence IDs, change deterministic severity/confidence, or create unsupported correlations.
- Never leak raw secret values in findings, logs, UI, or AI prompts.

## 3. Approaches Considered

1. **Single Next.js + TypeScript App with In-Memory Scan Store (Chosen):** Follows `PRD_6_HOUR.md` Section 8 directly. All intake, deterministic analysis, correlation, Gemma 4 integration, and UI live in one Next.js App Router codebase. Zero external DB/worker setup risk; fits 6 hours cleanly.
2. **Next.js + Supabase + Separate Python Worker:** Matches `TECHNICAL_ARCHITECTURE.md`'s full-scale deployment, but introduces multi-service deployment, RLS/auth, and queue plumbing that consume half the 6-hour window. Rejected for the 6-hour build.

## 4. Architecture & Key Decisions

- **Framework:** Next.js (App Router, TypeScript, Tailwind CSS) with `vitest` for fast unit/integration testing of analyzers, correlation, safety guards, and AI validation.
- **Safety & Bounds:**
  - GitHub URL parser accepts `https://github.com/<owner>/<repo>` (with optional `.git` or `/tree/<ref>`), rejects non-GitHub hosts, credentials in URLs, and malformed paths.
  - Snapshot bounds: `MAX_REPOSITORY_FILES = 200`, `MAX_FILE_BYTES = 100_000`, `MAX_REPOSITORY_BYTES = 2_000_000`, `SCAN_TIMEOUT_MS = 30_000`.
  - Excludes binaries, `node_modules/`, `.next/`, `dist/`, `build/`, `.git/`, lockfiles, and vendor directories.
  - Treats all repository source, comments, and READMEs as untrusted data.
- **Data Contracts:** Shared TypeScript types (`ScanRecord`, `EngineResult`, `Finding`, `Evidence`, `CorrelationGroup`, `CoverageSummary`, `AiExplanation`) in `src/lib/types/scan.ts`.
- **Gemma 4 Adapter:** Configured via `GEMMA_API_BASE_URL`, `GEMMA_API_KEY`, `GEMMA_MODEL` (optional). Validates JSON response and verifies every cited `findingId` and `evidenceId` exists in the supplied packet. Falls back to deterministic explanation on missing key, timeout, or validation failure.
- **UI & Design:** Implements `kagi_design_system.md` tokens (`#FFFFFF`, `#18181A`, `#6C5EDC`, `#FAFAFB`, `#F5F5F5`, `#E6F4DC`, `#E6E6E8`, `Plus Jakarta Sans` + `Inter`) across `/`, `/scan`, `/scan/[id]`, `/report/[id]`, `/report/[id]/evidence`, and `/report/[id]/finding/[findingId]`.

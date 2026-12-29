# Vibelytics

Evidence-first code intelligence for AI-built and conventionally developed web applications.

**Core principle:** deterministic tools discover; explicit rules connect; Gemma 4 explains; evidence proves.

## Features (6-Hour MVP)

- **Commit-Pinned GitHub Intake:** Validates public GitHub URLs, resolves default/selected branch to an immutable commit SHA, and fetches a bounded source snapshot (`MAX_REPOSITORY_FILES=200`, `MAX_FILE_BYTES=100KB`, `MAX_REPOSITORY_BYTES=2MB`) without executing any repository code.
- **Deterministic Analyzers:**
  - Discovery (frameworks, package managers)
  - Redacted secrets & exposed client env vars (`NEXT_PUBLIC_*`, `VITE_*`, `REACT_APP_*`)
  - Frontend API calls (`fetch`, `axios`) & backend route handlers (Next.js App Router, Express/Fastify)
  - SQL migration `CREATE TABLE` declarations & literal SQL column references
- **Cross-Layer Correlation:** Connects frontend API requests → backend route handlers → SQL migration columns to surface route mismatches and schema drift.
- **Gemma 4 Explanation + Fallback:** Sends redacted evidence packets, validates structured JSON and cited evidence IDs, and falls back cleanly to deterministic summaries when AI is unavailable.
- **Kagi-Styled Stitch UI:** Landing (`/`), Scanner (`/scan`), Scan Progress (`/scan/[id]`), Audit Report (`/report/[id]`), Evidence Inspector (`/report/[id]/evidence`), and Bug Report & Fix View (`/report/[id]/finding/[findingId]`).

## Quickstart

```bash
npm install
npm test
npm run dev
```

Open `http://localhost:3000` and click **View Sample Report** or **Start Analyzing** → **Try sample repo**.

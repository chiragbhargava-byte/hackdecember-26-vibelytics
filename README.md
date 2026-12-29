# Vibelytics

**Evidence-linked website intelligence with optional Gemma 4 explanations.**

[Live application](https://hackdecember-26-vibelytics.vercel.app/) · [Local setup](#run-locally) · [Architecture](#architecture) · [Gemma 4 integration](#gemma-4-integration)

## Project overview

Teams often have to piece together browser observations, source context, and scattered reports before deciding what to investigate. Vibelytics brings these views into one workflow.

Enter a public website and optionally a GitHub repository. The application collects observations, produces structured findings, and presents a report with supporting evidence. Gemma can turn those findings into a readable explanation when a model provider is configured.

**Project status** — MVP. The hosted deployment may differ from the latest source. Model availability depends on provider configuration.

## At a glance

| Input | Output |
| --- | --- |
| Public website URL | Page observations, browser diagnostics and findings |
| Optional public GitHub URL | Additional repository context |
| Optional Gemma API configuration | Structured explanation with evidence references |

## What it does

- Accepts a public website URL and an optional public GitHub repository URL.
- Collects page observations and, when a browser is available, rendered-page diagnostics and performance measurements.
- Presents findings with severity, confidence, supporting evidence, and recommendations.
- Shows scan progress and a dashboard of scans in the current server session.
- Supports report search, detail drawers, and ZIP export in the current local UI.

The hosted deployment may lag behind the latest source. Scan coverage depends on page availability and browser support. Reports do not establish that a site is free of bugs.

## Demo walkthrough

1. Open the [live application](https://hackdecember-26-vibelytics.vercel.app/) or run the project locally.
2. Enter a public website URL. The optional repository field accepts a public GitHub repository.
3. Start the scan and follow its progress.
4. Open the report and inspect a finding, its page context, and linked evidence.
5. Review the explanation source. A configured model may produce the summary; otherwise the deterministic fallback is shown.
6. In the current source, use report search and **Download ZIP** to export the report.

For a local walkthrough, the [DevSync website](https://devsync-two.vercel.app/) and [its repository](https://github.com/chiragbhargava-byte/devsync) are example inputs. Results vary with the target and scan environment.

## How it works

1. Enter a website URL and optionally a GitHub repository URL.
2. The Next.js API starts a scan and tracks progress.
3. The pipeline collects page observations and browser metrics. Optional repository context is collected separately.
4. Deterministic analysis produces findings and links them to evidence.
5. The explanation layer can use Gemma to summarize the findings. If the provider is unavailable or its response cannot be validated, the app uses a deterministic summary.
6. Open the report to explore findings, page data, browser diagnostics, and evidence.

## Gemma 4 integration

Gemma is the explanation layer. The application collects observations and creates findings before requesting a model explanation. This separation keeps the report usable when the model is unavailable and lets reviewers trace explanations back to recorded evidence.

### Model workflow

1. Collect a bounded packet of findings and evidence.
2. Request a structured explanation from the configured chat-completions endpoint.
3. Validate the JSON and referenced finding and evidence IDs.
4. Display the explanation source or use the deterministic fallback if the response is unavailable or invalid.

The website explainer uses an OpenAI-compatible chat-completions endpoint. The report labels model output and fallback output so readers can distinguish them.

To use Gemma 4, configure an API provider that supports the selected model and set the environment variables in `.env.local`.

```dotenv
GEMMA_API_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
GEMMA_API_KEY=your_api_key
GEMMA_MODEL=gemma-4-26b-a4b-it
GEMMA_TIMEOUT_SECONDS=20
```

Use a model ID supported by your provider. Keep the API key on the server and out of Git. The website explainer defaults to the Gemma 4 model ID above, while the older repository explainer and `.env.example` retain a Gemma 3 default. Set `GEMMA_MODEL` explicitly for consistent behavior.

Without a key, with no findings to explain, or when the provider fails or returns invalid JSON, the website report uses the deterministic fallback. Model explanations can contain errors and should be checked against the linked evidence.

## Architecture

```mermaid
flowchart TD
  UI[Browser UI] --> API[Next.js API routes]
  API --> ORCH[Scan orchestrator]
  ORCH --> WEB[Page and browser observations]
  ORCH --> REPO[Optional GitHub context]
  WEB --> RULES[Deterministic analysis]
  REPO --> RULES
  RULES --> AI[Explanation layer]
  AI --> MODEL[Gemma when configured]
  AI --> FALLBACK[Deterministic fallback]
  AI --> STORE[Session store]
  STORE --> REPORT[Dashboard and report]
```

| Area | Location |
| --- | --- |
| Pages and API routes | `src/app` |
| React interface | `src/components` |
| Scan orchestration | `src/lib/orchestrator` |
| Page and browser observations | `src/lib/crawler` |
| Analysis and correlation | `src/lib/engines`, `src/lib/analyzers`, `src/lib/correlation` |
| GitHub integration | `src/lib/github` |
| Gemma explanations | `src/lib/ai` |
| Session storage | `src/lib/store` |

The stack uses Next.js, React, TypeScript, Tailwind CSS, Playwright Core, and Vitest. The current website scan store is in memory, so scan history can disappear when the server restarts and is not shared reliably across server instances.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Enter a public website URL to start a scan. For browser diagnostics, make a supported Chromium-based browser available on the host or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

Copy `.env.example` to `.env.local` if you want to configure the optional model integration. Set `GEMMA_MODEL` explicitly as shown above. `GITHUB_TOKEN` is optional for public repository requests.

```bash
npm test
npx tsc --noEmit
npm run build
```

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Website URL entry |
| `/scan?scanId=...` | Scan progress |
| `/dashboard` | Current server-session scan history |
| `/results?scanId=...` | Findings and supporting report views |

## Current limitations

- Browser measurements are single-run observations and depend on the host environment.
- Authenticated workflows and server-side internals are outside the website observation scope.
- The current in-memory store is intended for an MVP and does not provide durable, distributed history.
- The model integration is optional. A fallback report remains available when AI is not configured.


## Deployment & Environment Variables

- `GEMMA_API_KEY`, `GEMMA_API_BASE_URL`, `GEMMA_MODEL` (`gemma-4-26b-a4b-it`), `GEMMA_TIMEOUT_SECONDS`: Optional Gemma 4 explanation layer (falls back to deterministic evidence-backed summaries when unset).
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`): Persistent shared scan store for multi-instance serverless or Cloudflare Workers deployments. Falls back to atomic file-backed persistence in `SCAN_STORE_DIR` (`os.tmpdir()/vibelytics-scans`) on Node.js.
- `PLAYWRIGHT_WS_ENDPOINT` (or `BROWSER_WS_ENDPOINT`): Remote Chromium WebSocket/CDP endpoint (`wss://...` or `http://...`) for environments that cannot launch local Chromium. If unavailable, browser inspection is honestly marked `available: false` and the scan completes as `partial`.
- `GITHUB_TOKEN`: Optional token to raise GitHub API rate limits when inspecting repositories.

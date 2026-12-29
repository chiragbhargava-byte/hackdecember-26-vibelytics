# Vibelytics

## Tagline

Turn website observations into evidence-linked reports with optional Gemma explanations.

## Inspiration

Understanding how a website behaves often means juggling browser observations, source context, and scattered notes. We wanted one place to bring that information together and make each finding easy to inspect.

## What it does

Vibelytics accepts a public website URL and an optional public GitHub repository. It collects page observations and available browser diagnostics, organizes findings with supporting evidence, and presents them in a searchable report. With a configured Gemma provider, it can also generate a readable explanation that references the collected evidence.

## How we built it

We built the interface and API with Next.js, React, and TypeScript. Playwright Core supplies browser observations when Chromium is available. A scan orchestrator coordinates collection and deterministic analysis. The explanation layer validates model responses and evidence references, with a deterministic summary available when the model cannot be used. Reports can be exported as a ZIP from the local interface.

## Challenges we ran into

Browser availability and differences between websites make observations variable. We separated collection, analysis, and explanation so reports remain useful when browser diagnostics or the model provider are unavailable. We also kept evidence references visible so readers can check explanations against the underlying observations.

## Accomplishments we’re proud of

- Connecting findings to inspectable evidence in one report.
- Making the explanation source visible and providing a fallback when Gemma is unavailable.
- Bringing scan progress, report search, and export into the interface.

## What we learned

Useful AI explanations depend on well-structured inputs and clear provenance. Keeping the model separate from the observation pipeline made the report easier to reason about and maintain.

## What’s next for Vibelytics

We’d like to improve report persistence across server instances, broaden observation coverage, and make comparisons across runs easier.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Playwright Core, Gemma, Vitest

## Try it out

[Live application](https://hackdecember-26-vibelytics.vercel.app/)

Enter a public website URL, start a scan, and open a finding to inspect its evidence. An optional public GitHub URL adds repository context. Hosted features may differ from the latest local source, and Gemma requires provider configuration.

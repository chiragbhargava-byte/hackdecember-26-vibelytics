import { Cpu, Lock, ShieldCheck } from "lucide-react";

const GEMMA_PILLARS = [
  {
    icon: Cpu,
    step: "01 · Evidence Packet",
    title: "Explains & Correlates Real Findings",
    description:
      "After deterministic engines crawl your site and inspect Chromium/repo signals, Gemma 4 (gemma-4-26b-a4b-it) synthesizes cross-page patterns, user impact, and fix priority.",
  },
  {
    icon: ShieldCheck,
    step: "02 · Strict Grounding",
    title: "Every Claim Cites Evidence IDs",
    description:
      "Responses are schema-validated against collected findingId and evidenceId records. Any ungrounded URL, file path, or status code is rejected automatically.",
  },
  {
    icon: Lock,
    step: "03 · Safe Fallback",
    title: "Secret-Redacted & Resilient",
    description:
      "Detected tokens and credentials are redacted before AI analysis. If the Gemma 4 endpoint is unreachable or unconfigured, Vibelytics still produces a full deterministic report.",
  },
];

export function GemmaSection() {
  return (
    <section
      id="gemma"
      className="border-b border-[#00000014] bg-[#FAFAFA]"
    >
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:py-16">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[65ch] space-y-2">
            <p className="font-mono text-[12px] uppercase tracking-wider text-[#4D4D4D]">
              AI Intelligence Layer
            </p>
            <h2 className="type-section-heading">
              How Vibelytics uses the Gemma 4 model.
            </h2>
            <p className="type-body text-[#4D4D4D]">
              Gemma 4 acts as the reasoning layer on top of verified scan
              evidence—never as a substitute for real crawling or browser
              diagnostics.
            </p>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-[6px] border border-[#00000014] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[12px] text-[#171717]">
            Model: gemma-4-26b-a4b-it
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {GEMMA_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="vercel-card flex flex-col gap-2.5 bg-[#FFFFFF] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#4D4D4D]">
                    {pillar.step}
                  </span>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#00000014] bg-[#FAFAFA] text-[#171717]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="text-[15px] font-medium text-[#171717]">
                  {pillar.title}
                </h3>
                <p className="text-[14px] leading-[1.5] text-[#4D4D4D]">
                  {pillar.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

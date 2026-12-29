import { Search, ShieldCheck, SlidersHorizontal } from "lucide-react";

const FEATURES = [
  {
    icon: Search,
    title: "Live + Source Correlation",
    description:
      "Audits your deployed site alongside an optional commit-pinned GitHub snapshot without executing repository code.",
  },
  {
    icon: SlidersHorizontal,
    title: "Searchable Finding Inspector",
    description:
      "Filter results by severity or check, inspect raw HTTP, DOM, and SQL evidence IDs, and view exact file/line references.",
  },
  {
    icon: ShieldCheck,
    title: "Transparent Coverage",
    description:
      "Clearly reports which checks ran, which were skipped (such as Database SQL checks when no repo is given), and scan limitations.",
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="border-b border-[#00000014] bg-[#FFFFFF]"
    >
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:py-16">
        <div className="mb-8 max-w-[65ch] space-y-2">
          <p className="font-mono text-[12px] uppercase tracking-wider text-[#4D4D4D]">
            What Vibelytics Is
          </p>
          <h2 className="type-section-heading">
            Built to catch what vibe-coded apps miss before launch.
          </h2>
          <p className="type-body text-[#4D4D4D]">
            Passive, read-only diagnostics designed for fast-shipped web apps—no
            SDKs, no mock findings, and no unverified guesses.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="vercel-card flex flex-col gap-2.5 p-5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#00000014] bg-[#FAFAFA] text-[#171717]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-[15px] font-medium text-[#171717]">
                    {feature.title}
                  </h3>
                </div>
                <p className="text-[14px] leading-[1.5] text-[#4D4D4D]">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

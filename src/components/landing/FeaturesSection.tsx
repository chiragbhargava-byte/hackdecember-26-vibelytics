import {
  FileArchive,
  GitBranch,
  Globe,
  Monitor,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const FEATURES = [
  {
    icon: Globe,
    title: "SSRF-Guarded Live Crawler",
    description:
      "Validates DNS against private/metadata IPs, respects robots.txt, tracks redirects, and maps internal routes across your deployed site.",
  },
  {
    icon: Monitor,
    title: "Headless Chromium Inspection",
    description:
      "Captures real JS console errors, uncaught exceptions, failed network requests, Paint API timings (TTFB, FCP, CLS), and 390px mobile overflow.",
  },
  {
    icon: GitBranch,
    title: "GitHub & SQL Schema Analysis",
    description:
      "Reads a commit-pinned snapshot without executing repo code to flag exposed NEXT_PUBLIC_ secrets, API route mismatches, and SQL column drift.",
  },
  {
    icon: ShieldCheck,
    title: "Security & SEO Checks",
    description:
      "Verifies HTTPS, CSP, HSTS, X-Content-Type-Options, Referrer-Policy, mixed content, canonical links, H1 headings, and Open Graph metadata.",
  },
  {
    icon: Sparkles,
    title: "Evidence-Grounded AI Summary",
    description:
      "Generates plain-language impact and fix priorities backed strictly by collected evidence IDs—never inventing files, URLs, or scores.",
  },
  {
    icon: FileArchive,
    title: "Searchable Reports & ZIP Export",
    description:
      "Filter findings by severity or layer, inspect raw evidence in a detail drawer, and export report.json, summary.md, and CSVs in one ZIP.",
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
            Paste your live website URL and optional GitHub repository. Vibelytics
            combines real browser diagnostics with static code checks into one
            evidence-backed report.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

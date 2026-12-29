const SECONDARY_CHECKS = [
  {
    name: "HTTP errors, route handlers & validation",
    fact: "Flags 5xx responses, framework header leaks, and unverified webhook signatures.",
  },
  {
    name: "Schema files & database access patterns",
    fact: "Audits SQL migrations for missing Row Level Security policies and unindexed tenant queries.",
  },
  {
    name: "Exposed key patterns & security headers",
    fact: "Scans client bundles for service-role keys, wildcard CORS, and missing CSP headers.",
  },
  {
    name: "Titles, social previews & crawl files",
    fact: "Verifies viewport meta tags, page titles, Open Graph tags, and crawlability.",
  },
];

export function EnginesShowcase() {
  return (
    <section id="checks" className="border-b border-[#00000014] bg-[#FAFAFA]">
      <div className="mx-auto max-w-[1200px] px-5 py-16 lg:py-20">
        <div className="mb-10 max-w-[65ch]">
          <h2 className="type-section-heading">
            One live render check and four source-level passes.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* 8 columns: Primary check */}
          <div className="lg:col-span-8">
            <div className="vercel-card flex min-h-[280px] flex-col justify-between p-6 sm:min-h-[340px]">
              <div className="space-y-2">
                <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#171717]">
                  Viewport, headings &amp; visible page structure
                </h3>
                <p className="max-w-[60ch] text-[16px] leading-[1.5] text-[#4D4D4D]">
                  Inspects the live rendered DOM for missing viewport tags,
                  layout shifts on async components, and broken keyboard focus
                  states.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4">
                  <div className="font-mono text-[11px] uppercase tracking-wide text-[#4D4D4D]">Stage 1</div>
                  <div className="mt-1 text-[14px] font-medium text-[#171717]">SSRF-Guarded Crawl</div>
                  <p className="mt-1 text-[12px] text-[#4D4D4D]">DNS validation, robots.txt, redirects &amp; internal page discovery.</p>
                </div>
                <div className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4">
                  <div className="font-mono text-[11px] uppercase tracking-wide text-[#4D4D4D]">Stage 2</div>
                  <div className="mt-1 text-[14px] font-medium text-[#171717]">Playwright Chromium</div>
                  <p className="mt-1 text-[12px] text-[#4D4D4D]">Console errors, network logs, Paint API timings &amp; 390px overflow.</p>
                </div>
                <div className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4">
                  <div className="font-mono text-[11px] uppercase tracking-wide text-[#4D4D4D]">Stage 3</div>
                  <div className="mt-1 text-[14px] font-medium text-[#171717]">Evidence &amp; ZIP Export</div>
                  <p className="mt-1 text-[12px] text-[#4D4D4D]">Verified findings linked to raw IDs with JSON, CSV &amp; Markdown export.</p>
                </div>
              </div>
            </div>
          </div>

          {/* 4 columns: Plain list */}
          <div className="lg:col-span-4">
            <ul className="divide-y divide-[#00000014] rounded-[6px] bg-[#FFFFFF] px-5 shadow-[0_0_0_1px_rgb(235,235,235)]">
              {SECONDARY_CHECKS.map((item) => (
                <li key={item.name} className="py-4">
                  <h3 className="text-[15px] font-medium text-[#171717]">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-[14px] leading-[1.43] text-[#4D4D4D]">
                    {item.fact}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

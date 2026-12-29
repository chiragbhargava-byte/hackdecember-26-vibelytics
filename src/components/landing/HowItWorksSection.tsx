const HOW_IT_WORKS_STAGES = [
  {
    stage: "Stage 1",
    title: "SSRF-Guarded Crawl",
    description:
      "Validates public DNS, respects robots.txt, tracks redirects, and discovers same-origin routes.",
  },
  {
    stage: "Stage 2",
    title: "Chromium & Repo Inspection",
    description:
      "Captures DOM diagnostics, network logs, Paint API timings, and commit-pinned GitHub checks.",
  },
  {
    stage: "Stage 3",
    title: "Evidence & ZIP Export",
    description:
      "Links every finding to raw evidence IDs with JSON, CSV, and Markdown export in one ZIP.",
  },
];

export function HowItWorksSection() {
  return (
    <section id="diff-proof" className="border-b border-[#00000014] bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:py-16">
        <div className="mb-10">
          <p className="font-mono text-[12px] uppercase tracking-wider text-[#4D4D4D]">
            How It Works
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW_IT_WORKS_STAGES.map((item) => (
              <div
                key={item.stage}
                className="rounded-[6px] border border-[#00000014] bg-[#FAFAFA] p-4"
              >
                <div className="font-mono text-[11px] uppercase tracking-wide text-[#4D4D4D]">
                  {item.stage}
                </div>
                <div className="mt-1 text-[14px] font-medium text-[#171717]">
                  {item.title}
                </div>
                <p className="mt-1 text-[13px] leading-[1.45] text-[#4D4D4D]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 border-t border-[#00000014] pt-10 lg:grid-cols-12 lg:items-start">
          {/* Left 4 columns */}
          <div className="lg:col-span-4">
            <h2 className="type-section-heading">
              No cryptic error codes. Just what broke and how to fix it.
            </h2>
          </div>

          {/* Right 7 columns */}
          <div className="space-y-5 lg:col-span-7 lg:col-start-6">
            <p className="type-body max-w-[65ch] text-[#4D4D4D]">
              Every finding names the exact file, line range, or HTTP header
              alongside what an attacker or user can actually do with it, plus
              a patch you can paste directly into your codebase.
            </p>

            <div className="vercel-card p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#00000014] pb-2.5">
                <span className="text-[14px] font-medium text-[#171717]">
                  Example: Row Level Security disabled on public table
                </span>
                <span className="font-mono text-[12px] text-[#4D4D4D]">
                  supabase/migrations/20261104_invoices.sql:1-8
                </span>
              </div>

              <p className="mb-3 max-w-[65ch] text-[14px] text-[#4D4D4D]">
                <code className="font-mono text-[12px] text-[#171717]">
                  public.invoices
                </code>{" "}
                was created with RLS disabled. Depending on{" "}
                <code className="font-mono text-[12px] text-[#171717]">
                  anon
                </code>{" "}
                /{" "}
                <code className="font-mono text-[12px] text-[#171717]">
                  authenticated
                </code>{" "}
                table grants, any client can query or modify another user&apos;s
                rows over PostgREST. Enable RLS and add an owner-based policy:
              </p>

              <pre className="overflow-x-auto rounded-[6px] bg-[#FAFAFA] p-3.5 font-mono text-[12px] leading-[1.67] text-[#171717] shadow-[0_0_0_1px_rgb(235,235,235)]">
                <code>{`ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own invoices"
ON public.invoices
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);`}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

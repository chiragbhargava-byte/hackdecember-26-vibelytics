const FIVE_CHECKS = [
  {
    name: "Frontend",
    fact: "Checks missing titles, descriptions, headings, image alt attributes, unlabeled inputs, duplicate IDs, 390px horizontal overflow, JS console errors, and Paint API timings (TTFB, FCP, LCP, CLS).",
  },
  {
    name: "Backend",
    fact: "Records failed XHR/fetch requests (4xx/5xx) and browser CORS errors, and matches frontend API calls against backend route handlers when a GitHub repo is supplied.",
  },
  {
    name: "Database",
    fact: "Evaluates SQL migrations in order for disabled RLS, default-deny tables with no policies, permissive USING (true) / WITH CHECK (true) policies, and SQL column drift.",
  },
  {
    name: "Security",
    fact: "Verifies HTTPS, CSP, HSTS, X-Content-Type-Options, Referrer-Policy, clickjacking headers, mixed content, and exposed NEXT_PUBLIC_ or hardcoded credentials in source.",
  },
  {
    name: "SEO",
    fact: "Checks canonical link tags, H1 structure, viewport meta tags, Open Graph metadata, and /robots.txt availability.",
  },
];

export function EnginesShowcase() {
  return (
    <section id="checks" className="border-b border-[#00000014] bg-[#FAFAFA]">
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:py-16">
        <div className="mb-8 max-w-[65ch] space-y-2">
          <p className="font-mono text-[12px] uppercase tracking-wider text-[#4D4D4D]">
            Five Checks
          </p>
          <h2 className="type-section-heading">
            Frontend, Backend, Database, Security &amp; SEO.
          </h2>
          <p className="type-body text-[#4D4D4D]">
            Every check runs against real collected browser, HTTP, and optional
            GitHub repository evidence.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FIVE_CHECKS.map((item) => (
            <article
              key={item.name}
              className="vercel-card flex flex-col gap-2 bg-[#FFFFFF] p-5"
            >
              <h3 className="text-[15px] font-medium text-[#171717]">
                {item.name}
              </h3>
              <p className="text-[14px] leading-[1.5] text-[#4D4D4D]">
                {item.fact}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

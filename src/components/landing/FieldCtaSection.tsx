import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FieldCtaSection() {
  return (
    <section className="border-b border-[#00000014] bg-[#EBEBEB]">
      <div className="mx-auto max-w-[1200px] px-5 py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-12">
            <h2 className="type-section-heading max-w-none text-[#171717]">
              Run all five checks against your repository and live URL before
              you ship.
            </h2>
          </div>

          <div className="space-y-5 lg:col-span-8">
            <p className="type-body max-w-[65ch] text-[#4D4D4D]">
              Submit any public website URL to run an SSRF-protected crawl,
              headless Chromium DOM &amp; network inspection, security header
              checks, and downloadable ZIP report export.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link href="/#audit-form">
                <Button size="lg">
                  Scan a live website
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" size="lg">
                  Open dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

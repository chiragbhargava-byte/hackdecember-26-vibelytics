import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FieldCtaSection() {
  return (
    <section className="border-b border-[#00000014] bg-[#EBEBEB]">
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-12">
            <h2 className="type-section-heading max-w-none text-[#171717]">
              Ready to audit your build before you ship?
            </h2>
          </div>

          <div className="space-y-5 lg:col-span-8">
            <p className="type-body max-w-[65ch] text-[#4D4D4D]">
              Enter a public URL and optional GitHub repository above to start a
              read-only scan or review your recent scan history.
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

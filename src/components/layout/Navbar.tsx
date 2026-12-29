"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Checks", href: "/#checks" },
  { label: "Diff example", href: "/#diff-proof" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Live scan", href: "/scan" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#00000014] bg-[#FAFAFA]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-8">
          <BrandLogo href="/" />
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const isActive =
                !item.href.startsWith("/#") && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-[34px] items-center rounded-[6px] px-3 text-[14px] font-medium transition-colors duration-150 vibe-focus",
                    isActive
                      ? "bg-[#EBEBEB] text-[#171717]"
                      : "text-[#4D4D4D] hover:bg-[#EBEBEB]/60 hover:text-[#171717]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link href="/results">
            <Button variant="outline" size="sm">
              Latest report
            </Button>
          </Link>
          <Link href="/#audit-form">
            <Button size="sm" className="vibe-btn-primary">
              Test your build
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <button
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-panel"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-[6px] bg-[#FFFFFF] text-[#171717] shadow-[0_0_0_1px_rgb(235,235,235)] hover:bg-[#F2F2F2] vibe-focus md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-panel"
          className="border-t border-[#00000014] bg-[#FFFFFF] px-5 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const isActive =
                !item.href.startsWith("/#") && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex min-h-[44px] items-center rounded-[6px] px-3 text-[15px] vibe-focus",
                    isActive
                      ? "bg-[#EBEBEB] font-medium text-[#171717]"
                      : "text-[#4D4D4D] hover:bg-[#FAFAFA] hover:text-[#171717]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#00000014] pt-3">
              <Link href="/results" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  Latest report
                </Button>
              </Link>
              <Link href="/#audit-form" onClick={() => setMobileOpen(false)}>
                <Button className="w-full vibe-btn-primary">
                  Test your build
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

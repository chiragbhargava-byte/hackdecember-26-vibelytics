import Link from "next/link";
import { ArrowUpRight, Github, Linkedin } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

const GITHUB_REPO_URL =
  "https://github.com/chiragbhargava-byte/hackdecember-26-vibelytics";
const LINKEDIN_URL = "https://www.linkedin.com/in/chirag-bhargava--tech/";

export function Footer() {
  return (
    <footer className="border-t border-[#00000014] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand */}
          <div className="flex flex-col gap-3 md:col-span-5">
            <BrandLogo href="/" />
            <p className="max-w-sm text-[14px] leading-[1.5] text-[#4D4D4D]">
              Live URL &amp; GitHub repository auditor for Frontend, Backend,
              Database, Security &amp; SEO.
            </p>
            <span className="text-[12px] text-[#71717B]">
              Read-only · SSRF-guarded · Zero SDK required
            </span>
          </div>

          {/* Navigation */}
          <div className="flex flex-col gap-2.5 md:col-span-2">
            <span className="text-[13px] font-medium text-[#171717]">
              Navigate
            </span>
            <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Checks
                </Link>
              </li>
              <li>
                <Link href="/#diff-proof" className="hover:text-[#171717] vibe-focus rounded">
                  Diff example
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#171717] vibe-focus rounded">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/scan" className="hover:text-[#171717] vibe-focus rounded">
                  Live scan
                </Link>
              </li>
              <li>
                <Link href="/results" className="hover:text-[#171717] vibe-focus rounded">
                  Latest report
                </Link>
              </li>
            </ul>
          </div>

          {/* Audit Layers */}
          <div className="flex flex-col gap-2.5 md:col-span-3">
            <span className="text-[13px] font-medium text-[#171717]">
              Audit layers
            </span>
            <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Frontend &amp; Performance
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Backend &amp; APIs
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Database &amp; Schema
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Security &amp; SEO
                </Link>
              </li>
            </ul>
          </div>

          {/* Project & Author Links */}
          <div className="flex flex-col gap-2.5 md:col-span-2">
            <span className="text-[13px] font-medium text-[#171717]">
              Connect
            </span>
            <div className="flex flex-col gap-2">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] px-3 py-2 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#EBEBEB] vibe-focus"
              >
                <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>GitHub Repo</span>
                <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#4D4D4D]" aria-hidden="true" />
              </a>
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] px-3 py-2 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#EBEBEB] vibe-focus"
              >
                <Linkedin className="h-4 w-4 shrink-0 text-[#0A66C2]" aria-hidden="true" />
                <span>LinkedIn</span>
                <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#4D4D4D]" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#00000014] pt-5 text-[12px] text-[#71717B]">
          <span>© 2026 Vibelytics · Built by Chirag Bhargava</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#171717]"
            >
              <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
              LinkedIn
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#171717]"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

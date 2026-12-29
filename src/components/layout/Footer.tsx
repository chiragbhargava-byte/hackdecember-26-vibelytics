import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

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
              Live URL &amp; GitHub repository auditor for vibe-coded web apps.
            </p>
            <span className="text-[12px] text-[#71717B]">
              Read-only · Zero SDK required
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

          {/* Five Checks */}
          <div className="flex flex-col gap-2.5 md:col-span-3">
            <span className="text-[13px] font-medium text-[#171717]">
              Checks
            </span>
            <ul className="flex flex-col gap-1.5 text-[13px] text-[#4D4D4D]">
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Frontend
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Backend
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Database
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  Security
                </Link>
              </li>
              <li>
                <Link href="/#checks" className="hover:text-[#171717] vibe-focus rounded">
                  SEO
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
                <GitHubIcon className="h-4 w-4 shrink-0" />
                <span>GitHub Repo</span>
                <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#4D4D4D]" aria-hidden="true" />
              </a>
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[6px] border border-[#00000014] bg-[#FAFAFA] px-3 py-2 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#EBEBEB] vibe-focus"
              >
                <LinkedInIcon className="h-4 w-4 shrink-0 text-[#0A66C2]" />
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
              <LinkedInIcon className="h-3.5 w-3.5" />
              LinkedIn
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#171717]"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

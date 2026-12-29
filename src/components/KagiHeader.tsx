import Link from 'next/link';

interface KagiHeaderProps {
  active?: 'landing' | 'scanner' | 'report' | 'evidence';
  scanId?: string;
}

export function KagiHeader({ active = 'landing', scanId }: KagiHeaderProps) {
  return (
    <header className="w-full border-b border-outline bg-background">
      <div className="max-w-7xl mx-auto px-lg py-md flex flex-wrap items-center justify-between gap-gutter">
        <div className="flex flex-wrap items-center gap-lg min-w-0">
          <Link href="/" className="flex items-center gap-md rounded-full shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary text-on-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                radar
              </span>
            </span>
            <span className="font-headline text-[24px] leading-[1.33] font-semibold text-on-surface-strong">
              Vibelytics
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden sm:flex items-center gap-xs">
            <Link
              href="/scan"
              className={`px-md py-sm rounded-full font-label text-[14px] font-semibold transition-colors duration-150 ${
                active === 'scanner'
                  ? 'bg-overlay text-on-surface-strong'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              Scanner
            </Link>
            <Link
              href={scanId ? `/report/${scanId}` : '/report/demo'}
              className={`px-md py-sm rounded-full font-label text-[14px] font-semibold transition-colors duration-150 ${
                active === 'report'
                  ? 'bg-overlay text-on-surface-strong'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              Audit Report
            </Link>
            <Link
              href={scanId ? `/report/${scanId}/evidence` : '/report/demo/evidence'}
              className={`px-md py-sm rounded-full font-label text-[14px] font-semibold transition-colors duration-150 ${
                active === 'evidence'
                  ? 'bg-overlay text-on-surface-strong'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              Evidence Inspector
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-gutter shrink-0">
          <Link
            href="/report/demo"
            className="inline-flex items-center justify-center gap-xs bg-surface-container text-on-surface-variant font-label text-[14px] font-semibold px-md py-sm rounded-full border border-outline hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 shrink-0"
          >
            View Sample Report
          </Link>
          <Link
            href="/scan"
            className="inline-flex items-center justify-center gap-xs bg-primary text-on-primary font-label text-[14px] font-semibold px-md py-sm rounded-full hover:opacity-90 transition-opacity duration-150 shrink-0"
          >
            Start Analyzing
          </Link>
        </div>
      </div>
    </header>
  );
}

import type { Severity, FindingStatus, CoverageState } from '@/lib/types/scan';

const SEVERITY_STYLES: Record<Severity, string> = {
  critical: 'bg-[#FFE5E5] text-[#9B1C1C] border-[#F8B4B4]',
  high: 'bg-[#FFF0E0] text-[#9A3412] border-[#FDBA74]',
  medium: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
  low: 'bg-surface-container text-on-surface-variant border-outline',
  info: 'bg-overlay-strong text-on-surface border-outline',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-flex items-center px-md py-xs rounded-full border font-label text-[12px] font-semibold uppercase tracking-wide ${SEVERITY_STYLES[severity]}`}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: FindingStatus }) {
  return (
    <span
      className={`inline-flex items-center px-md py-xs rounded-full border font-label text-[12px] font-semibold ${
        status === 'confirmed'
          ? 'bg-surface-container-high text-on-surface-strong border-outline'
          : 'bg-surface-container text-on-surface-variant border-outline'
      }`}
    >
      {status === 'confirmed' ? 'Confirmed' : 'Candidate'}
    </span>
  );
}

export function CoverageBadge({ state }: { state: CoverageState }) {
  const styles: Record<CoverageState, string> = {
    checked: 'bg-surface-container-high text-on-surface-strong border-outline',
    partial: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
    not_assessed: 'bg-surface-container text-on-surface-variant border-outline',
  };
  const label =
    state === 'checked' ? 'Checked' : state === 'partial' ? 'Partial' : 'Not Assessed';
  return (
    <span
      className={`inline-flex items-center px-md py-xs rounded-full border font-label text-[12px] font-semibold ${styles[state]}`}
    >
      {label}
    </span>
  );
}

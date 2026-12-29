import { ScanProgressView } from '@/components/scan/ScanProgressView';

export const dynamic = 'force-dynamic';

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<{ scanId?: string; url?: string; repo?: string }>;
}) {
  const params = await searchParams;
  return (
    <ScanProgressView
      scanId={params.scanId}
      websiteUrl={params.url}
      repoUrl={params.repo}
    />
  );
}

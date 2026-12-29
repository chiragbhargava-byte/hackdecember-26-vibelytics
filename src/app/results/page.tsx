import { getWebsiteScanRecord, listWebsiteScanRecords } from '@/lib/store/website-scan-store';
import { ResultsClientLoader } from '@/components/results/ResultsClientLoader';

export const dynamic = 'force-dynamic';

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ scanId?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.scanId;

  const serverScan = targetId
    ? getWebsiteScanRecord(targetId)
    : listWebsiteScanRecords()[0];

  return <ResultsClientLoader scanId={targetId} initialScan={serverScan ?? null} />;
}

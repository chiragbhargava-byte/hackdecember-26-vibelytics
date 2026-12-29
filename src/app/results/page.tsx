import { cookies } from 'next/headers';
import {
  getWebsiteScanRecordForOwner,
  listWebsiteScanRecordsForOwner,
  sanitizeWebsiteScanForClient,
} from '@/lib/store/website-scan-store';
import { isValidVisitorSessionId, VISITOR_SESSION_COOKIE } from '@/lib/security/session';
import { ResultsClientLoader } from '@/components/results/ResultsClientLoader';

export const dynamic = 'force-dynamic';

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ scanId?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.scanId;
  const cookieStore = await cookies();
  const rawSid = cookieStore.get(VISITOR_SESSION_COOKIE)?.value;
  const sessionId = isValidVisitorSessionId(rawSid) ? rawSid : undefined;

  const serverScan = targetId
    ? await getWebsiteScanRecordForOwner(targetId, sessionId)
    : (await listWebsiteScanRecordsForOwner(sessionId))[0];

  return (
    <ResultsClientLoader
      scanId={targetId}
      initialScan={serverScan ? sanitizeWebsiteScanForClient(serverScan) : null}
    />
  );
}

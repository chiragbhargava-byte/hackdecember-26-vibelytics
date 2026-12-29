import Link from 'next/link';
import { getWebsiteScanRecord, listWebsiteScanRecords } from '@/lib/store/website-scan-store';
import { WebsiteReportView } from '@/components/results/ResultsView';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ scanId?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.scanId;

  const scan = targetId
    ? getWebsiteScanRecord(targetId)
    : listWebsiteScanRecords()[0];

  if (!scan) {
    return (
      <AppShell title="Scan Report" subtitle="No report found">
        <div className="mx-auto max-w-2xl">
          <Card className="vercel-card">
            <CardContent className="p-8 text-center space-y-3">
              <h2 className="text-[18px] font-medium text-[#171717]">
                {targetId ? `Scan "${targetId}" not found` : 'No live scans have been run yet'}
              </h2>
              <p className="text-[14px] text-[#4D4D4D]">
                Vibelytics never displays fabricated or demo reports in place of a real website scan.
              </p>
              <Link href="/">
                <Button className="vibe-btn-primary">Scan a Live Website</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  return <WebsiteReportView scan={scan} />;
}

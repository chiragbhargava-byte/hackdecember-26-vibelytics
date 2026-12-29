import Link from 'next/link';
import { cookies } from 'next/headers';
import { listWebsiteScanRecordsForOwner } from '@/lib/store/website-scan-store';
import { isValidVisitorSessionId, VISITOR_SESSION_COOKIE } from '@/lib/security/session';
import { AppShell } from '@/components/layout/AppShell';
import { AuditInputForm } from '@/components/landing/AuditInputForm';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const rawSid = cookieStore.get(VISITOR_SESSION_COOKIE)?.value;
  const sessionId = isValidVisitorSessionId(rawSid) ? rawSid : undefined;
  const scans = await listWebsiteScanRecordsForOwner(sessionId);
  const completed = scans.filter((s) => s.status === 'completed' || s.status === 'partial');
  const totalFindings = completed.reduce((acc, s) => acc + s.findings.length, 0);
  const scored = completed.filter((s) => s.healthScore !== null).map((s) => s.healthScore as number);
  const avgScore =
    scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;

  return (
    <AppShell
      title="Dashboard"
      subtitle="Live website scans executed in this server session (zero mock data)"
    >
      <div className="mx-auto max-w-7xl space-y-5">
        <AuditInputForm
          targetRoute="/scan"
          title="Scan a Public Website"
          submitLabel="Start Live Scan"
          compact
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="vercel-card">
            <CardContent className="p-4">
              <div className="text-[12px] text-[#4D4D4D]">Total Real Scans</div>
              <div className="mt-1 font-mono text-[28px] font-medium tabular-nums text-[#171717]">
                {scans.length}
              </div>
            </CardContent>
          </Card>
          <Card className="vercel-card">
            <CardContent className="p-4">
              <div className="text-[12px] text-[#4D4D4D]">Verified Findings</div>
              <div className="mt-1 font-mono text-[28px] font-medium tabular-nums text-[#171717]">
                {totalFindings}
              </div>
            </CardContent>
          </Card>
          <Card className="vercel-card">
            <CardContent className="p-4">
              <div className="text-[12px] text-[#4D4D4D]">Average Health Score</div>
              <div className="mt-1 font-mono text-[28px] font-medium tabular-nums text-[#171717]">
                {avgScore !== null ? avgScore : '—'}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="vercel-card">
          <CardHeader>
            <CardTitle className="text-[16px]">Recent Real Website Scans</CardTitle>
            <CardDescription>
              Every row links to its own isolated crawl, browser diagnostics, and evidence report.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {scans.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-[#4D4D4D]">
                No websites scanned yet. Enter any public URL above to run a real scan.
              </p>
            ) : (
              <div className="divide-y divide-[#00000014]">
                {scans.map((scan) => (
                  <Link
                    key={scan.id}
                    href={
                      scan.status === 'completed' || scan.status === 'partial'
                        ? `/results?scanId=${encodeURIComponent(scan.id)}`
                        : `/scan?scanId=${encodeURIComponent(scan.id)}&url=${encodeURIComponent(scan.targetUrl)}`
                    }
                    className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-[#FAFAFA] px-2 rounded-[6px] transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[#171717]">{scan.hostname}</div>
                      <div className="font-mono text-[12px] text-[#4D4D4D]">
                        {scan.finalUrl} · {scan.pagesCrawled} page(s) · {scan.findings.length} finding(s)
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {scan.healthScore !== null && (
                        <span className="font-mono text-[14px] font-medium tabular-nums text-[#171717]">
                          {scan.healthScore}/100
                        </span>
                      )}
                      <Badge
                        variant={scan.status === 'failed' ? 'destructive' : 'secondary'}
                        className="uppercase text-[11px]"
                      >
                        {scan.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getReportData } from "@/lib/reporting";
import { type RangeKey, type Granularity } from "@/lib/reporting-types";
import ReportingView from "@/components/dashboard/ReportingView";

export const dynamic = "force-dynamic";

const RANGES: RangeKey[] = ["30d", "3m", "6m", "12m"];
const GRANS: Granularity[] = ["day", "week", "month"];

export default async function ReportingPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; gran?: string }>;
}) {
  await requireTabAccess("/dashboard/reporting");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const sp = await searchParams;
  const range = (RANGES.includes(sp.range as RangeKey) ? sp.range : "6m") as RangeKey;
  const granularity = (GRANS.includes(sp.gran as Granularity) ? sp.gran : "month") as Granularity;
  const data = await getReportData(ctx, { range, granularity });

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Reports</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Revenue, conversion and team performance across the account. Numbers reconcile with the dashboard.
        </p>
      </header>

      <ReportingView data={data} />
    </div>
  );
}

import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getReportData } from "@/lib/reporting";
import { type RangeKey, type Granularity } from "@/lib/reporting-types";
import ReportingView from "@/components/dashboard/ReportingView";
import Page from "@/components/dashboard/Page";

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
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "Reporting" }]}
      title="Reporting"
    >
      <ReportingView data={data} />
    </Page>
  );
}

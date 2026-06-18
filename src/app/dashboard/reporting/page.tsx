import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getReportData } from "@/lib/reporting";
import ReportingView from "@/components/dashboard/ReportingView";

export const dynamic = "force-dynamic";

export default async function ReportingPage() {
  await requireTabAccess("/dashboard/reporting");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const data = await getReportData(ctx);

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

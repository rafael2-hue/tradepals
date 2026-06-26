import { getAuthContext } from "@/lib/auth";
import { listJobs, listStaff } from "@/lib/jobs";
import Page from "@/components/dashboard/Page";
import ScheduleView from "@/components/dashboard/ScheduleView";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // All staff (WEB-201): listJobs scopes to owned/assigned, so an employee only gets
  // their own jobs; admins get everyone + a per-engineer filter (staff is [] for non-admins).
  const [jobs, staff] = await Promise.all([listJobs(ctx), listStaff(ctx)]);
  const todayISO = new Date().toISOString().slice(0, 10);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Schedule" }]} title="Schedule" scroll={false}>
      <ScheduleView jobs={jobs} staff={staff} todayISO={todayISO} />
    </Page>
  );
}

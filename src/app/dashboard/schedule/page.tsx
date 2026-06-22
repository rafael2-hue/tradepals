import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs } from "@/lib/jobs";
import Page from "@/components/dashboard/Page";
import ScheduleView from "@/components/dashboard/ScheduleView";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  // Team-tier oversight surface — owners/managers only (WEB-129).
  if (!deriveAccess(ctx).isAdmin) redirect("/dashboard");

  const jobs = await listJobs(ctx);
  const todayISO = new Date().toISOString().slice(0, 10);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Schedule" }]} title="Schedule" scroll={false}>
      <ScheduleView jobs={jobs} todayISO={todayISO} />
    </Page>
  );
}

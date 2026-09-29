import { DEMO_STAFF, demoJobs } from "@/lib/demo-data";
import Page from "@/components/dashboard/Page";
import ScheduleView from "@/components/dashboard/ScheduleView";

export const dynamic = "force-dynamic";

/** Demo mirror of /dashboard/schedule (WEB-325) — real view, fixture jobs. */
export default function DemoSchedulePage() {
  const todayISO = new Date().toISOString().slice(0, 10);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Schedule" }]} title="Schedule" scroll={false}>
      <ScheduleView jobs={demoJobs()} staff={DEMO_STAFF} todayISO={todayISO} feedToken={null} />
    </Page>
  );
}

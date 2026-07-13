import { deriveAccess } from "@/lib/access";
import { DEMO_CTX, DEMO_STAFF, demoJobs } from "@/lib/demo-data";
import JobsTable from "@/components/dashboard/JobsTable";
import { JobsFilterProvider } from "@/components/dashboard/JobsFilter";
import JobsToolbar from "@/components/dashboard/JobsToolbar";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

/** Demo mirror of /dashboard/jobs (WEB-325) — real components, fixture rows. */
export default function DemoJobsPage() {
  const access = deriveAccess(DEMO_CTX);

  return (
    <JobsFilterProvider
      rows={demoJobs()}
      staff={DEMO_STAFF}
      isAdmin={access.isAdmin}
      canViewMoney={access.can("view_financials")}
      initialStatus="all"
      initialAssignee="all"
    >
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Jobs" }]}
        title="Jobs"
        actions={<JobsToolbar />}
      >
        <JobsTable />
      </Page>
    </JobsFilterProvider>
  );
}

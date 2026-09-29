import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs, listStaff, JOB_STATUS_ORDER, type JobStatus } from "@/lib/jobs";
import JobsTable from "@/components/dashboard/JobsTable";
import { JobsFilterProvider } from "@/components/dashboard/JobsFilter";
import JobsToolbar from "@/components/dashboard/JobsToolbar";
import JobsCreate from "@/components/dashboard/JobsCreate";
import UseTemplateButton from "@/components/dashboard/UseTemplateButton";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; assignee?: string }>;
}) {
  await requireTabAccess("/dashboard/jobs"); // WEB-413 — the full Jobs list is owner/admin-only
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const [rows, staff] = await Promise.all([listJobs(ctx), listStaff(ctx)]);
  const sp = await searchParams;
  const initialStatus = JOB_STATUS_ORDER.includes(sp.status as JobStatus) ? (sp.status as JobStatus) : "all";
  const initialAssignee = sp.assignee || "all";

  return (
    <JobsFilterProvider
      rows={rows}
      staff={staff}
      isAdmin={access.isAdmin}
      canViewMoney={access.can("view_financials")}
      initialStatus={initialStatus}
      initialAssignee={initialAssignee}
    >
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Jobs" }]}
        title="Jobs"
        actions={
          <>
            <JobsToolbar />
            <UseTemplateButton />
            <JobsCreate />
          </>
        }
      >
        <RealtimeRefresh subs={[{ table: "jobs" }]} />
        <JobsTable />
      </Page>
    </JobsFilterProvider>
  );
}

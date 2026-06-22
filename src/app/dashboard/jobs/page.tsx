import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs, listStaff, type JobStatus } from "@/lib/jobs";
import JobsTable from "@/components/dashboard/JobsTable";
import { JobsFilterProvider } from "@/components/dashboard/JobsFilter";
import JobsToolbar from "@/components/dashboard/JobsToolbar";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

const VALID: JobStatus[] = ["new", "quoted", "invoiced", "paid"];

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; assignee?: string }>;
}) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const [rows, staff] = await Promise.all([listJobs(ctx), listStaff(ctx)]);
  const sp = await searchParams;
  const initialStatus = VALID.includes(sp.status as JobStatus) ? (sp.status as JobStatus) : "all";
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
        create={{ href: "/dashboard/quotes/new", label: "New quote" }}
        actions={<JobsToolbar />}
      >
        <JobsTable />
      </Page>
    </JobsFilterProvider>
  );
}

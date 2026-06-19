import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs, listStaff, type JobStatus } from "@/lib/jobs";
import JobsTable from "@/components/dashboard/JobsTable";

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
  const initialStatus = VALID.includes(sp.status as JobStatus)
    ? (sp.status as JobStatus)
    : "all";
  const initialAssignee = sp.assignee || "all";

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Jobs &amp; leads</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {access.isAdmin
            ? "Every job and lead across the account."
            : "The jobs assigned to you."}
        </p>
      </header>

      <JobsTable
        rows={rows}
        staff={staff}
        isAdmin={access.isAdmin}
        canViewMoney={access.can("view_financials")}
        initialStatus={initialStatus}
        initialAssignee={initialAssignee}
      />
    </div>
  );
}

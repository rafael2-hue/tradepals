import Link from "next/link";
import { Plus } from "lucide-react";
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
    <div className="flex flex-col gap-4 p-4 sm:p-5 lg:h-[100dvh] lg:gap-5 lg:overflow-hidden lg:p-6">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Pipeline</h1>
          <p className="mt-1.5 text-[15px] text-muted">
            {access.isAdmin
              ? "Every lead, quote and invoice in one place — filter by stage."
              : "Your jobs, from lead to paid — filter by stage."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/quotes/new"
            className="inline-flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600"
          >
            <Plus className="h-4 w-4" /> New quote
          </Link>
          {access.can("view_financials") ? (
            <Link
              href="/dashboard/invoices/new"
              className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[14px] font-medium text-ink hover:bg-canvas"
            >
              <Plus className="h-4 w-4" /> New invoice
            </Link>
          ) : null}
        </div>
      </header>

      <div className="min-h-0 flex-1 lg:overflow-y-auto">
        <JobsTable
          rows={rows}
          staff={staff}
          isAdmin={access.isAdmin}
          canViewMoney={access.can("view_financials")}
          initialStatus={initialStatus}
          initialAssignee={initialAssignee}
        />
      </div>
    </div>
  );
}

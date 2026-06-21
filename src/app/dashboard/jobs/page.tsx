import Link from "next/link";
import { Plus } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs, listStaff, type JobStatus } from "@/lib/jobs";
import JobsTable from "@/components/dashboard/JobsTable";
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
  const initialStatus = VALID.includes(sp.status as JobStatus)
    ? (sp.status as JobStatus)
    : "all";
  const initialAssignee = sp.assignee || "all";

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Jobs" }]}
      title="Jobs"
      create={{ href: "/dashboard/quotes/new", label: "New quote" }}
      actions={
        access.can("view_financials") ? (
          <Link
            href="/dashboard/invoices/new"
            className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <Plus className="h-4 w-4" /> New invoice
          </Link>
        ) : null
      }
    >
      <JobsTable
        rows={rows}
        staff={staff}
        isAdmin={access.isAdmin}
        canViewMoney={access.can("view_financials")}
        initialStatus={initialStatus}
        initialAssignee={initialAssignee}
      />
    </Page>
  );
}

import { Fragment } from "react";
import Link from "next/link";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import {
  getProject,
  getProjectEvents,
  listProjectJobs,
  listLinkableJobs,
  listProjectCerts,
  PROJECT_STATUS_META,
} from "@/lib/projects";
import { listProjectAttachments } from "@/lib/documents";
import type { DocItem } from "@/lib/documents";
import { updateProject } from "@/app/dashboard/projects/actions";
import { FileText, ShieldCheck } from "@/lib/icons";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import { InlineField } from "@/components/dashboard/InlineField";
import JobActivity from "@/components/dashboard/JobActivity";
import ProjectLinkedJobs from "@/components/dashboard/ProjectLinkedJobs";
import ProjectRecordMenu from "@/components/dashboard/ProjectRecordMenu";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import MoreDetails from "@/components/dashboard/MoreDetails";

export const dynamic = "force-dynamic";

function fmt(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

/**
 * A coloured status dot + label derived from a free-text status string (the jobs
 * table carries invoice/payment status; certs carry an issue status). Grey by
 * default, green when settled/approved, red on failure — mirrors the mock's
 * grey/amber/green dots (no icons). Blue is never a status colour (money-only).
 */
function RawStatus({ value }: { value: string | null }) {
  const s = (value ?? "").toLowerCase();
  let dot = "bg-zinc-400";
  let text = "text-muted";
  if (/paid|approved|accepted|issued|passed|complete|active|satisfactory/.test(s)) {
    dot = "bg-green-600";
    text = "text-green-600";
  } else if (/progress|sent|on site|on the way|await/.test(s)) {
    dot = "bg-amber-600";
    text = "text-amber-600";
  } else if (/fail|overdue|unsatisf|reject/.test(s)) {
    dot = "bg-red-500";
    text = "text-red-600";
  }
  const label = value ? value.charAt(0).toUpperCase() + value.slice(1) : "—";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${text}`}>
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}

/* One row of the read-only Properties card (mock 22-project-detail.html). */
function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[6px] text-[13px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-medium text-ink">{children}</span>
    </div>
  );
}

/* An editable Properties row — the label plus a right-aligned InlineField (WEB-426). */
function EditPropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[3px] text-[13px]">
      <span className="shrink-0 text-muted">{label}</span>
      <div className="-mr-1 flex min-w-0 justify-end">{children}</div>
    </div>
  );
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const canMoney = deriveAccess(ctx).can("view_financials"); // WEB-413 — money-READ gate

  const [project, jobs, linkableJobs, events, projectCerts, projectDocs] = await Promise.all([
    getProject(id),
    listProjectJobs(ctx, id),
    listLinkableJobs(ctx),
    getProjectEvents(id),
    listProjectCerts(id),
    listProjectAttachments(id),
  ]);

  if (!project) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/projects" className="text-[13px] text-ink hover:underline">
          ← Back to projects
        </Link>
        <p className="mt-6 text-[13px] text-muted">Project not found, or you don&apos;t have access to it.</p>
      </div>
    );
  }

  const chip = PROJECT_STATUS_META[project.status];
  const displayName = project.name?.trim() || "Untitled project"; // empty new project (WEB-250)
  const client = project.clientCompany || project.customerName || null;
  const lead = project.members.find((m) => m.role === "lead")?.name ?? null;
  const projectType = typeof project.meta?.type === "string" ? project.meta.type : "";

  // WEB-426 — project value = sum of the linked jobs' value (money-gated; each job's
  // value is already 0 for money-blind staff, so the sum is naturally hidden).
  const projectValue = canMoney ? jobs.reduce((sum, j) => sum + (j.value || 0), 0) : 0;

  // One quiet line under the title (simplicity, 9 Oct 2026): client · N jobs · value.
  // The address and the rest live in Details, so nothing shows twice.
  const summary = [
    client,
    project.jobCount ? `${project.jobCount} ${project.jobCount === 1 ? "job" : "jobs"}` : null,
    canMoney && projectValue > 0 ? gbp(projectValue) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Details: client and address always; type and dates once they're set, the empty
  // ones under More details. Lead is set from the members UI, so it only shows when set.
  const optional = [
    {
      key: "type",
      set: Boolean(projectType),
      row: (
        <EditPropRow label="Type">
          <InlineField
            value={projectType}
            placeholder="Add type"
            addIcon={false}
            onSave={async (v) => {
              "use server";
              return await updateProject(id, { meta: { type: v.trim() } });
            }}
            className="font-medium text-ink"
          />
        </EditPropRow>
      ),
    },
    {
      key: "started",
      set: Boolean(project.startsOn),
      row: (
        <EditPropRow label="Started">
          <InlineField
            value={project.startsOn ? project.startsOn.slice(0, 10) : ""}
            display={fmt(project.startsOn)}
            placeholder="Set date"
            inputType="date"
            addIcon={false}
            onSave={async (v) => {
              "use server";
              return await updateProject(id, { startsOn: v || null });
            }}
            className="font-medium text-ink"
          />
        </EditPropRow>
      ),
    },
    {
      key: "handover",
      set: Boolean(project.dueOn),
      row: (
        <EditPropRow label="Target handover">
          <InlineField
            value={project.dueOn ? project.dueOn.slice(0, 10) : ""}
            display={fmt(project.dueOn)}
            placeholder="Set date"
            inputType="date"
            addIcon={false}
            onSave={async (v) => {
              "use server";
              return await updateProject(id, { dueOn: v || null });
            }}
            className="font-medium text-ink"
          />
        </EditPropRow>
      ),
    },
  ];
  const unset = optional.filter((o) => !o.set);
  const docCount = projectCerts.length + projectDocs.length;

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RealtimeRefresh
        subs={[
          { table: "projects", filter: `id=eq.${id}` },
          { table: "project_events", filter: `project_id=eq.${id}` },
        ]}
      />
      <RecordDetailsProvider>
        <PageHeader
          breadcrumb={[
            { label: "Workspace" },
            { label: "Projects", href: "/dashboard/projects" },
            { label: displayName },
          ]}
          title={displayName}
          mobileTitle={false}
          actions={
            <>
              <ProjectRecordMenu projectId={project.id} />
              <OpenDetailsToggle />
            </>
          }
        />
        {/* Simplicity first (founder, 9 Oct 2026): straight on the canvas, no cards — the
            project and its jobs on the left, its details and paperwork on the right. */}
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-9 overflow-y-auto px-4 pt-5 sm:mx-0 sm:px-0 lg:flex-row lg:gap-12 lg:overflow-hidden">
          <div className="min-w-0 space-y-7 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {/* Title + status, then one summary line. The heading IS the canonical project
                name (editing propagates to the breadcrumb). */}
            <div>
              <div className="flex items-center gap-3">
                <InlineField
                  id="project-title"
                  value={project.name ?? ""}
                  placeholder="Add a name"
                  addIcon={false}
                  onSave={async (v) => {
                    "use server";
                    return await updateProject(id, { name: v });
                  }}
                  className="-ml-1 text-[17px] font-semibold tracking-[-0.01em] text-ink max-lg:text-[24px] max-lg:font-bold max-lg:tracking-[-0.02em]"
                />
                <StatusBadge {...chip} />
              </div>
              {summary ? <p className="mt-0.5 text-[13px] text-faint">{summary}</p> : null}
            </div>

            {/* Jobs in this project — add/unlink, the same title/status/value/assignee as
                the Jobs tab (WEB-426). */}
            <ProjectLinkedJobs projectId={id} jobs={jobs} linkable={linkableJobs} canMoney={canMoney} />
          </div>

          <RecordAside>
            <div className="flex shrink-0 flex-col gap-6 lg:w-[340px] lg:min-h-0 lg:overflow-y-auto">
              <CollapsibleCard title="Details">
                {/* Editable inline fields — each calls updateProject(id, {...}) (WEB-426). */}
                <EditPropRow label="Client">
                  <InlineField
                    value={project.clientCompany ?? ""}
                    placeholder="Add client"
                    addIcon={false}
                    onSave={async (v) => {
                      "use server";
                      return await updateProject(id, { clientCompany: v });
                    }}
                    className="font-medium text-ink"
                  />
                </EditPropRow>
                <EditPropRow label="Address">
                  <InlineField
                    value={project.siteAddress ?? ""}
                    placeholder="Add address"
                    addIcon={false}
                    onSave={async (v) => {
                      "use server";
                      return await updateProject(id, { siteAddress: v });
                    }}
                    className="font-medium text-ink"
                  />
                </EditPropRow>
                {lead ? <PropRow label="Lead">{lead}</PropRow> : null}
                {optional
                  .filter((o) => o.set)
                  .map((o) => (
                    <Fragment key={o.key}>{o.row}</Fragment>
                  ))}
                {unset.length ? (
                  <div className="mt-1">
                    <MoreDetails>
                      {unset.map((o) => (
                        <Fragment key={o.key}>{o.row}</Fragment>
                      ))}
                    </MoreDetails>
                  </div>
                ) : null}
              </CollapsibleCard>

              {docCount > 0 ? (
                <CollapsibleCard title="Documents" count={docCount}>
                  <LinkedDocs certs={projectCerts} docs={projectDocs} />
                </CollapsibleCard>
              ) : null}

              {events.length > 0 ? (
                <CollapsibleCard title="History" count={events.length} defaultOpen={false}>
                  <JobActivity events={events.map((e) => ({ ...e, body: null }))} />
                </CollapsibleCard>
              ) : null}
            </div>
          </RecordAside>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

/**
 * The project's certificates and files, one plain row each. Certs carry a status;
 * plain documents don't (DocItem has no status field), so theirs shows the date.
 */
function LinkedDocs({
  certs,
  docs,
}: {
  certs: { id: string; type: string; status: string | null }[];
  docs: DocItem[];
}) {
  return (
    <ul className="space-y-0.5">
      {certs.map((c) => (
        <li key={c.id} className="flex items-center gap-2.5 py-1.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-faint" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{c.type}</span>
          {c.status ? <RawStatus value={c.status} /> : null}
        </li>
      ))}
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-2.5 py-1.5">
          <FileText className="h-4 w-4 shrink-0 text-faint" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{d.name}</span>
          <span className="shrink-0 text-[12px] text-faint">{d.createdAtLabel}</span>
        </li>
      ))}
    </ul>
  );
}

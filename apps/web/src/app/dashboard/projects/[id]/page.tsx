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
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import { InlineField } from "@/components/dashboard/InlineField";
import JobActivity from "@/components/dashboard/JobActivity";
import ProjectLinkedJobs from "@/components/dashboard/ProjectLinkedJobs";
import ProjectRecordMenu from "@/components/dashboard/ProjectRecordMenu";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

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
      <div className="flex min-w-0 justify-end">{children}</div>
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

  // ── WEB-423/426 — record header meta line: "Client · Address · N jobs · £Value".
  const metaParts: { text: string; strong?: boolean; money?: boolean }[] = [];
  if (client) metaParts.push({ text: client, strong: true });
  if (project.siteAddress) metaParts.push({ text: project.siteAddress });
  metaParts.push({ text: `${project.jobCount} ${project.jobCount === 1 ? "job" : "jobs"}` });
  if (canMoney) metaParts.push({ text: projectValue > 0 ? gbp(projectValue) : "—", money: true });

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
          actions={
            <>
              <ProjectRecordMenu projectId={project.id} />
              <OpenDetailsToggle />
            </>
          }
        />
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 sm:mx-0 sm:gap-5 sm:px-0 lg:overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
            {/* Main panel — mirrors 22-project-detail.html (minus the Phase timeline). */}
            <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div className="p-5 sm:p-6">
                {/* rec-top — title + status chip. The heading IS the canonical project
                    name (editing propagates to breadcrumb + Properties); it renders as
                    plain text until clicked, matching the mock. */}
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
                    className="-ml-1 text-[17px] font-semibold tracking-[-0.01em] text-ink"
                  />
                  <StatusBadge {...chip} />
                </div>

                {/* meta line — Client · Address · N jobs · £Value */}
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                  {metaParts.map((p, i) => (
                    <span key={i} className="flex items-center gap-2">
                      {i > 0 ? <span className="text-line">·</span> : null}
                      <span className={p.money ? "font-medium text-brand-500" : p.strong ? "font-medium text-ink" : ""}>
                        {p.text}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Jobs in this project — real, editable mini table (add/unlink + populated
                    columns) with the same title/status/value/assignee as the Jobs tab (WEB-426). */}
                <div className="mt-6">
                  <ProjectLinkedJobs projectId={id} jobs={jobs} linkable={linkableJobs} canMoney={canMoney} />
                </div>
              </div>
            </Panel>

            {/* Aside — Properties · Linked documents · Activity (mock's 3 cards). */}
            <RecordAside>
              <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
                <CollapsibleCard title="Properties">
                  <div className="-mt-1">
                    {/* Editable inline fields — same InlineField + "use server" wrapper the
                        project title uses; each calls updateProject(id, {...}) (WEB-426). */}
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
                    {/* Lead is members-based (set via the members UI) — read-only here (FLAGGED). */}
                    <PropRow label="Lead">{lead ?? "—"}</PropRow>
                    {/* Value — computed sum of linked jobs' value (money-gated); read-only, blue. */}
                    {canMoney ? (
                      <PropRow label="Value">
                        {projectValue > 0 ? <span className="text-brand-500">{gbp(projectValue)}</span> : "—"}
                      </PropRow>
                    ) : null}
                    <PropRow label="Jobs">{project.jobCount}</PropRow>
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
                  </div>
                </CollapsibleCard>

                <CollapsibleCard title="Linked documents" count={projectCerts.length + projectDocs.length}>
                  <LinkedDocs certs={projectCerts} docs={projectDocs} />
                </CollapsibleCard>

                <CollapsibleCard title="Activity" count={events.length}>
                  <JobActivity events={events.map((e) => ({ ...e, body: null }))} />
                </CollapsibleCard>
              </div>
            </RecordAside>
          </div>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

/**
 * Linked documents (mock: icon tile · title · subtitle · status pill). Certs
 * carry a status; plain documents don't (DocItem has no status field), so their
 * pill slot is empty — FLAGGED as a data gap, not invented.
 */
function LinkedDocs({
  certs,
  docs,
}: {
  certs: { id: string; type: string; status: string | null }[];
  docs: DocItem[];
}) {
  if (certs.length === 0 && docs.length === 0) {
    return <p className="text-[13px] text-faint">No documents linked yet.</p>;
  }
  return (
    <div className="-mt-1 space-y-0.5">
      {certs.map((c) => (
        <div key={c.id} className="flex items-center gap-2.5 py-1.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted">
            <ShieldCheck className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <div className="truncate text-[12.5px] font-medium text-ink">{c.type}</div>
            <div className="text-[11px] text-faint">Certificate</div>
          </span>
          {c.status ? <RawStatus value={c.status} /> : null}
        </div>
      ))}
      {docs.map((d) => (
        <div key={d.id} className="flex items-center gap-2.5 py-1.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted">
            <FileText className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <div className="truncate text-[12.5px] font-medium text-ink">{d.name}</div>
            <div className="text-[11px] text-faint">{d.createdAtLabel}</div>
          </span>
        </div>
      ))}
    </div>
  );
}

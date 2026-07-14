import Link from "next/link";
import { getAuthContext } from "@/lib/auth";
import {
  getProject,
  getProjectEvents,
  listProjectJobs,
  listProjectCerts,
  PROJECT_STATUS_META,
  type ProjectJobLite,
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
import ProjectRecordMenu from "@/components/dashboard/ProjectRecordMenu";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

function fmt(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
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

/* One row of the static Properties card (mock 22-project-detail.html). */
function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[6px] text-[13px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-medium text-ink">{children}</span>
    </div>
  );
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [project, jobs, events, projectCerts, projectDocs] = await Promise.all([
    getProject(id),
    listProjectJobs(id),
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
  const isComplete = project.status === "completed";

  // ── WEB-423 — record header meta line: "Client · Address · N jobs · £Value".
  // Projects carry no stored value and the job list isn't cost-aggregated, so the
  // value slot renders "—" (FLAGGED: needs a data change to populate).
  const metaParts: { text: string; strong?: boolean }[] = [];
  if (client) metaParts.push({ text: client, strong: true });
  if (project.siteAddress) metaParts.push({ text: project.siteAddress });
  metaParts.push({ text: `${project.jobCount} ${project.jobCount === 1 ? "job" : "jobs"}` });
  metaParts.push({ text: "—", strong: true }); // £value — no data source (flagged)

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
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pt-4 sm:gap-5">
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
                      <span className={p.strong ? "font-medium text-ink" : ""}>{p.text}</span>
                    </span>
                  ))}
                </div>

                {/* overall progress — status proxy (only "completed" is a true 100%).
                    A real % + phase label need job-phase data (FLAGGED, not loaded). */}
                <div className="mt-3 flex items-center gap-3">
                  <span className="inline-block h-1.5 w-[220px] overflow-hidden rounded-full bg-canvas align-middle">
                    <span className="block h-full rounded-full bg-ink" style={{ width: isComplete ? "100%" : "0%" }} />
                  </span>
                  <span className="text-[12px] font-medium text-ink">{isComplete ? "100%" : "—"}</span>
                  <span className="text-[12px] text-faint">{chip.label}</span>
                </div>

                {/* Jobs in this project · N */}
                <div className="mt-6 mb-2 text-[11.5px] font-medium text-faint">
                  Jobs in this project · {jobs.length}
                </div>
                <JobsTable jobs={jobs} />
              </div>
            </Panel>

            {/* Aside — Properties · Linked documents · Activity (mock's 3 cards). */}
            <RecordAside>
              <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
                <CollapsibleCard title="Properties">
                  <div className="-mt-1">
                    <PropRow label="Client">{client ?? "—"}</PropRow>
                    <PropRow label="Address">{project.siteAddress ?? "—"}</PropRow>
                    <PropRow label="Lead">{lead ?? "—"}</PropRow>
                    <PropRow label="Value">—</PropRow>
                    <PropRow label="Jobs">{project.jobCount}</PropRow>
                    <PropRow label="Type">—</PropRow>
                    <PropRow label="Started">{fmt(project.startsOn)}</PropRow>
                    <PropRow label="Target handover">{fmt(project.dueOn)}</PropRow>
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
 * Jobs table (mock: Job · Phase · Status · Scheduled · Value · Assignee).
 * Only Job + Status have a data source in the loaded ProjectJobLite; Phase,
 * Scheduled, Value and Assignee render "—" (FLAGGED — the loader would need to
 * select those columns, a data change that is out of scope for this presentation
 * pass). Rows link to the job (presentation affordance, not invented data).
 */
function JobsTable({ jobs }: { jobs: ProjectJobLite[] }) {
  if (jobs.length === 0) {
    return <p className="text-[13px] text-faint">No jobs in this project yet.</p>;
  }
  const th = "px-2.5 pb-2 pt-1 text-left text-[11.5px] font-medium text-faint";
  const td = "px-2.5 py-2 text-[13px] text-ink";
  return (
    <div className="-mx-2.5 overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${th} w-[30%]`}>Job</th>
            <th className={`${th} w-[15%]`}>Phase</th>
            <th className={`${th} w-[14%]`}>Status</th>
            <th className={`${th} w-[13%]`}>Scheduled</th>
            <th className={`${th} w-[10%] text-right`}>Value</th>
            <th className={`${th} w-[18%] pl-6`}>Assignee</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id} className="group">
              <td className={`${td} rounded-l-lg group-hover:bg-canvas`}>
                <Link href={`/dashboard/jobs/${j.id}`} className="font-medium text-ink hover:underline">
                  {j.name}
                </Link>
              </td>
              <td className={`${td} text-muted group-hover:bg-canvas`}>—</td>
              <td className={`${td} group-hover:bg-canvas`}>
                <RawStatus value={j.status} />
              </td>
              <td className={`${td} text-muted group-hover:bg-canvas`}>—</td>
              <td className={`${td} text-right tabular-nums group-hover:bg-canvas`}>—</td>
              <td className={`${td} rounded-r-lg pl-6 text-muted group-hover:bg-canvas`}>—</td>
            </tr>
          ))}
        </tbody>
      </table>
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

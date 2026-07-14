import Link from "next/link";
import { getAuthContext } from "@/lib/auth";
import { listStaff } from "@/lib/jobs";
import {
  getProject,
  getProjectEvents,
  listProjectJobs,
  listLinkableJobs,
  listProjectContacts,
  listProjectCerts,
  listLinkableProjectCerts,
  PROJECT_STATUS_META,
} from "@/lib/projects";
import { listProjectAttachments } from "@/lib/documents";
import { updateProject } from "@/app/dashboard/projects/actions";
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import { InlineField } from "@/components/dashboard/InlineField";
import AddressField from "@/components/dashboard/AddressField";
import JobActivity from "@/components/dashboard/JobActivity";
import ProjectProperties from "@/components/dashboard/ProjectProperties";
import ProjectMembers from "@/components/dashboard/ProjectMembers";
import ProjectLinkedJobs from "@/components/dashboard/ProjectLinkedJobs";
import SnagList from "@/components/dashboard/SnagList";
import ProjectLinks from "@/components/dashboard/ProjectLinks";
import ProjectRecordMenu from "@/components/dashboard/ProjectRecordMenu";
import ProjectComments from "@/components/dashboard/ProjectComments";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import { getProjectComments } from "@/lib/project-comments";

export const dynamic = "force-dynamic";

function fmt(d: string | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}


export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [project, jobs, linkable, contacts, staff, events, comments, projectCerts, linkableProjectCerts, projectDocs] =
    await Promise.all([
      getProject(id),
      listProjectJobs(id),
      listLinkableJobs(ctx),
      listProjectContacts(ctx),
      listStaff(ctx),
      getProjectEvents(id),
      getProjectComments(id, ctx.userId),
      listProjectCerts(id),
      listLinkableProjectCerts(),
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
  const timeline =
    project.startsOn || project.dueOn ? `${fmt(project.startsOn) || "—"} → ${fmt(project.dueOn) || "—"}` : "—";

  // WEB-422 — record header meta + overall progress (22-project-detail.html). The
  // mock's "· £value" is NOT included: projects carry no stored value and the loader
  // doesn't aggregate job totals (data change — deferred, flagged). Progress is a
  // status proxy (only "completed" is a true 100%). Phase-timeline card OMITTED.
  const headerMeta = [
    project.clientCompany || project.customerName,
    project.siteAddress,
    `${project.jobCount} ${project.jobCount === 1 ? "job" : "jobs"}`,
  ].filter(Boolean) as string[];
  const isComplete = project.status === "completed";

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RealtimeRefresh
        subs={[
          { table: "projects", filter: `id=eq.${id}` },
          { table: "project_members", filter: `project_id=eq.${id}` },
          { table: "project_comments", filter: `project_id=eq.${id}` },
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
          titleAccessory={
            <>
              <StatusBadge {...chip} />
              {project.clientCompany ? <span className="text-[13px] text-faint">for {project.clientCompany}</span> : null}
            </>
          }
          actions={
            <>
              <ProjectRecordMenu projectId={project.id} />
              <OpenDetailsToggle />
            </>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pt-4 sm:gap-5">
          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
            {/* Main panel — everything inline-editable, mirroring the Jobs detail (WEB-312) */}
            <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div className="space-y-6 p-5 sm:p-6">
                {/* The heading IS the canonical project name — editing it propagates to
                    the breadcrumb and Properties (same mechanic as the job title, WEB-214). */}
                <InlineField
                  id="project-title"
                  value={project.name ?? ""}
                  placeholder="Add a name"
                  addIcon={false}
                  onSave={async (v) => {
                    "use server";
                    return await updateProject(id, { name: v });
                  }}
                  className="-ml-1 text-[22px] font-medium tracking-[-0.02em] text-ink"
                />

                {/* WEB-422 — record meta ("client · address · N jobs") + overall progress
                    bar, matching 22-project-detail.html. Phase-timeline card intentionally
                    OMITTED (founder). £value + a true % need a data change (flagged). */}
                <div className="-mt-4 space-y-2.5">
                  {headerMeta.length ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                      {headerMeta.map((part, i) => (
                        <span key={i} className="flex items-center gap-2">
                          {i > 0 ? <span className="text-line">·</span> : null}
                          <span className={i === 0 ? "font-medium text-ink" : ""}>{part}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex items-center gap-3">
                    <span className="inline-block h-1.5 w-[220px] overflow-hidden rounded-full bg-line align-middle">
                      <span
                        className="block h-full rounded-full bg-ink"
                        style={{ width: isComplete ? "100%" : "0%" }}
                      />
                    </span>
                    <span className="text-[12px] font-medium text-ink">{isComplete ? "100%" : "—"}</span>
                    <span className="text-[12px] text-faint">{chip.label}</span>
                  </div>
                </div>

                {/* Overview — inline-editable; always present (was read-only + hidden when empty) */}
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Overview</h2>
                  <InlineField
                    value={project.description ?? ""}
                    placeholder="Add an overview"
                    multiline
                    onSave={async (v) => {
                      "use server";
                      return await updateProject(id, { description: v });
                    }}
                    className="-ml-1 w-full text-[13px] text-muted"
                  />
                </section>

                {/* Proof of Work — directly under the Overview (WEB-220, was "Snaglist" in the aside). */}
                <section>
                  <h2 className="text-[13px] font-semibold text-ink">Proof of Work</h2>
                  <div className="mt-3">
                    <SnagList projectId={project.id} snags={project.snags} />
                  </div>
                </section>

                {/* Details — editable in place like the Jobs Customer section. Customer is a
                    linked contact and Timeline is owned by Properties — both stay read-only here. */}
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Details</h2>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    <EditRow label="Client">
                      <InlineField
                        value={project.clientCompany ?? ""}
                        placeholder="Add a client / contractor"
                        onSave={async (v) => {
                          "use server";
                          return await updateProject(id, { clientCompany: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Customer">
                      <span className={project.customerName ? "" : "text-faint"}>{project.customerName || "—"}</span>
                    </EditRow>
                    <EditRow label="Address">
                      <AddressField
                        value={project.siteAddress ?? ""}
                        placeholder="Add a site address"
                        onSave={async (sel) => {
                          "use server";
                          return await updateProject(id, { siteAddress: sel.address });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Timeline">
                      <span className={timeline === "—" ? "text-faint" : ""}>{timeline}</span>
                    </EditRow>
                  </dl>
                </section>

                <ProjectLinkedJobs projectId={project.id} jobs={jobs} linkable={linkable} />
              </div>
            </Panel>

            {/* Aside */}
            <RecordAside>
              <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
                <CollapsibleCard title="Properties">
                  <ProjectProperties
                    projectId={project.id}
                    name={project.name}
                    status={project.status}
                    clientCompany={project.clientCompany}
                    contactId={project.contactId}
                    customerName={project.customerName}
                    siteAddress={project.siteAddress}
                    startsOn={project.startsOn}
                    dueOn={project.dueOn}
                    contacts={contacts}
                  />
                </CollapsibleCard>

                <CollapsibleCard title="Members" count={project.members.length}>
                  <ProjectMembers projectId={project.id} members={project.members} staff={staff} />
                </CollapsibleCard>

                <CollapsibleCard title="Linked" count={projectCerts.length + projectDocs.length}>
                  <ProjectLinks
                    projectId={project.id}
                    ownerId={ctx.userId}
                    certs={projectCerts}
                    linkableCerts={linkableProjectCerts}
                    docs={projectDocs}
                  />
                </CollapsibleCard>

                <CollapsibleCard title="Activity" count={events.length}>
                  {/* WEB-312 — reuse the Jobs activity timeline (tone dots + show-more)
                      instead of the hand-rolled list. */}
                  <JobActivity events={events.map((e) => ({ ...e, body: null }))} />
                </CollapsibleCard>
                <CollapsibleCard title="Comments" count={comments.length}>
                  <ProjectComments projectId={project.id} comments={comments} />
                </CollapsibleCard>
              </div>
            </RecordAside>
          </div>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

// Same row primitive as the Jobs detail's editable Customer grid (WEB-312).
function EditRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <dt className="w-16 shrink-0 text-[12px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

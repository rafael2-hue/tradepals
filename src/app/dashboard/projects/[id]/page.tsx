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
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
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

function fmtEvent(d: string): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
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
            {/* Main panel */}
            <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div className="space-y-6 p-5 sm:p-6">
                {project.description ? (
                  <section>
                    <h2 className="text-[13px] font-semibold text-ink">Overview</h2>
                    <p className="mt-3 text-[13px] text-muted">{project.description}</p>
                  </section>
                ) : null}

                {/* Proof of Work — directly under the Overview (WEB-220, was "Snaglist" in the aside). */}
                <section>
                  <h2 className="text-[13px] font-semibold text-ink">Proof of Work</h2>
                  <div className="mt-3">
                    <SnagList projectId={project.id} snags={project.snags} />
                  </div>
                </section>

                <section>
                  <h2 className="text-[13px] font-semibold text-ink">Details</h2>
                  <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field label="Client / contractor" value={project.clientCompany || "—"} />
                    <Field label="Customer" value={project.customerName || "—"} />
                    <Field label="Site address" value={project.siteAddress || "—"} />
                    <Field label="Timeline" value={timeline} />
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
                  {events.length ? (
                    <ul className="space-y-2.5">
                      {events.map((e) => (
                        <li key={e.id} className="flex items-baseline justify-between gap-3">
                          <span className="text-[13px] text-ink">{e.title}</span>
                          <span className="shrink-0 text-[12px] text-faint">{fmtEvent(e.occurredAt)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[13px] text-faint">No activity yet.</p>
                  )}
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[13px] text-ink">{value}</dd>
    </div>
  );
}

import Link from "next/link";
import { Mail, Star, Check } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getJob, getJobEvents, getLinkedCerts, listStaff, listAccountMembers, listLinkableCerts } from "@/lib/jobs";
import { JOB_STATUS_META, type JobStatus } from "@/lib/jobs-types";
import { listProjects } from "@/lib/projects";
import { listJobAttachments } from "@/lib/documents";
import { geocodeAddress } from "@/lib/geocode";
import { updateJobFields } from "@/app/dashboard/jobs/actions";
import { listContactsLite } from "@/lib/customers";
import { getLinkedEmailsForJob } from "@/lib/email-links";
import { getAuthoredNotes } from "@/lib/job-notes";
import JobActions from "@/components/dashboard/JobActions";
import JobActivity from "@/components/dashboard/JobActivity";
import JobNotes from "@/components/dashboard/JobNotes";
import PassLead from "@/components/dashboard/PassLead";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import JobProperties from "@/components/dashboard/JobProperties";
import JobRecordMenu from "@/components/dashboard/JobRecordMenu";
import { InlineField } from "@/components/dashboard/InlineField";
import BackfillJobGeo from "@/components/dashboard/BackfillJobGeo";
import JobLinks from "@/components/dashboard/JobLinks";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
// Static Mapbox image with a large RED pin (WEB-215). @2x keeps it crisp.
function staticMapUrl(lat: number, lng: number): string {
  return (
    `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/` +
    `pin-l+ff0000(${lng},${lat})/${lng},${lat},14,0/360x300@2x` +
    `?access_token=${MAPBOX_TOKEN}`
  );
}

// ── Lifecycle flow (mock 15-job-detail.html): Enquiry · Quoted · Accepted ·
// Scheduled · In progress · Invoice · Paid. Derived from the stored work_status;
// "Accepted" has no distinct status so it's inferred from Scheduled-and-later
// (FLAGGED — an approximation, not a new data source).
const FLOW_STEPS = ["Enquiry", "Quoted", "Accepted", "Scheduled", "In progress", "Invoice", "Paid"] as const;
function flowIndex(status: JobStatus): number {
  switch (status) {
    case "new":
      return 0;
    case "quoted":
      return 1;
    case "scheduled":
      return 3;
    case "on_the_way":
    case "on_site":
    case "in_progress":
    case "awaiting_parts":
    case "completed":
      return 4;
    case "invoiced":
      return 5;
    case "paid":
      return 6;
    default:
      return 0; // cancelled — off-pipeline
  }
}

function FlowStepper({ status }: { status: JobStatus }) {
  const cur = flowIndex(status);
  return (
    <div className="flex items-center pb-1 pt-4">
      {FLOW_STEPS.map((label, i) => {
        const done = i < cur;
        const current = i === cur;
        const circle = done
          ? "border-green-600 bg-green-600 text-paper"
          : current
            ? "border-amber-600 bg-amber-600 text-paper"
            : "border-line bg-paper text-faint";
        const text = done ? "text-green-600" : current ? "text-amber-600" : "text-faint";
        return (
          <div key={label} className="flex items-center" style={i === 0 ? undefined : { flex: 1 }}>
            {i > 0 ? (
              <span className={`h-[1.6px] flex-1 ${i <= cur ? "bg-green-600" : "bg-line"}`} />
            ) : null}
            <span className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium ${text}`}>
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border-[1.6px] ${circle}`}>
                {done ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
              </span>
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// Static tab strip (mock). Overview is the live page; the others are visual only
// on this pass (FLAGGED — no tab routing wired here). Rendered as inert spans.
const TABS = ["Overview", "Quote", "Invoice", "Certificate", "Photos", "Activity"] as const;

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const [job, events, certs, staff, members, contacts, linkedEmails, authoredNotes, linkableCerts, projects, jobDocs] = await Promise.all([
    getJob(id),
    getJobEvents(id),
    getLinkedCerts(id),
    listStaff(ctx), // admin-only — feeds the reassign picker
    listAccountMembers(), // all members — resolves the assignee name for everyone (WEB-271)
    listContactsLite(ctx),
    getLinkedEmailsForJob(id),
    getAuthoredNotes(id, ctx.userId),
    listLinkableCerts(),
    listProjects(ctx),
    listJobAttachments(id),
  ]);

  if (!job) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/jobs" className="text-[13px] text-brand-600 hover:underline">
          ← Back to jobs
        </Link>
        <p className="mt-6 text-[13px] text-muted">Job not found, or you don&apos;t have access to it.</p>
      </div>
    );
  }

  // WEB-385 — the job's name is its title (job_summary) ONLY.
  const displayName = job.jobSummary || "Untitled job";
  const statusMeta = JOB_STATUS_META[job.status];
  // Linked project (WEB-222) — derive the name from the projects list.
  const linkedProject = job.projectId
    ? { id: job.projectId, name: projects.find((p) => p.id === job.projectId)?.name ?? "Project" }
    : null;
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));
  const assignedMember = members.find((s) => s.id === job.assignedTo);
  const assigneeName = assignedMember?.name ?? "Unassigned";
  const assigneeAvatar = assignedMember?.avatarUrl ?? null;

  // Location (WEB-215) — prefer stored coords; geocode an address-only job so the
  // map renders now, and persist the result once via <BackfillJobGeo>.
  let geoLat = job.lat;
  let geoLng = job.lng;
  let backfill: { lat: number; lng: number } | null = null;
  if ((geoLat == null || geoLng == null) && job.address) {
    const g = await geocodeAddress(job.address);
    if (g) {
      geoLat = g.lat;
      geoLng = g.lng;
      backfill = g;
    }
  }
  const hasGeo = geoLat != null && geoLng != null;
  const deepLinkQuery = job.address || (hasGeo ? `${geoLat},${geoLng}` : "");
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deepLinkQuery)}`;
  const appleMapsUrl = `https://maps.apple.com/?q=${encodeURIComponent(deepLinkQuery)}`;
  const showMap = hasGeo && !!MAPBOX_TOKEN;
  const canViewMoney = access.can("view_financials");

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RealtimeRefresh
        subs={[
          { table: "jobs", filter: `id=eq.${id}` },
          { table: "job_notes", filter: `job_id=eq.${id}` },
          { table: "job_events", filter: `job_id=eq.${id}` },
        ]}
      />
      <RecordDetailsProvider>
        <PageHeader
          breadcrumb={[{ label: "Workspace" }, { label: "Jobs", href: "/dashboard/jobs" }, { label: displayName }]}
          title={displayName}
          titleAccessory={<span className="text-[13px] capitalize text-faint">{job.source} job</span>}
          actions={
            <>
              <JobRecordMenu jobId={job.id} />
              <OpenDetailsToggle />
            </>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pt-4 sm:gap-5">
          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
            {/* Main panel — rebuilt to 15-job-detail.html. The map (WEB-215) and the
                money actions (Mark paid / Send invoice) are retained real features that
                the static mock doesn't depict. */}
            <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div className="space-y-5 p-5 sm:p-6">
                {/* Header region — title/status/star + value + actions; the location map
                    sits in the top-right white space (absolute, fixed footprint). */}
                <div className={`relative ${showMap ? "min-h-[154px]" : ""}`}>
                  <div className={`space-y-4 ${showMap ? "pr-[196px]" : ""}`}>
                    {/* rec-top — title (inline-editable, renders as text) + status chip +
                        favourite star. Favourite state isn't loaded on the job detail, so
                        the star is a muted placeholder (FLAGGED, not invented). */}
                    <div className="flex items-center gap-3">
                      <InlineField
                        id="job-title"
                        value={job.jobSummary ?? ""}
                        placeholder="Add a title"
                        addIcon={false}
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { jobSummary: v });
                        }}
                        className="-ml-1 text-[17px] font-semibold tracking-[-0.01em] text-ink"
                      />
                      <StatusBadge kind={statusMeta.kind} label={statusMeta.label} tint={statusMeta.tint} />
                      <Star className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                    </div>

                    {canViewMoney ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-faint">Value</span>
                        <InlineField
                          value={job.value ? String(job.value) : ""}
                          placeholder="Add a value"
                          inputType="number"
                          money
                          onSave={async (v) => {
                            "use server";
                            await updateJobFields(id, { value: Number(v) || 0 });
                          }}
                          className="text-[18px] font-medium text-ink"
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-start gap-2">
                      <JobActions
                        jobId={job.id}
                        canMarkPaid={canViewMoney}
                        canSendInvoice={canViewMoney && job.value > 0 && job.status !== "paid"}
                        invoiceSent={job.status === "invoiced"}
                        isPaid={job.status === "paid"}
                        isCompleted={job.completed}
                      />
                      {access.can("pass_leads") ? <PassLead jobId={job.id} /> : null}
                    </div>
                  </div>

                  {showMap ? (
                    <div className="absolute right-0 top-0">
                      <div className="relative h-[150px] w-[180px] overflow-hidden rounded-xl border border-line shadow-button">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={staticMapUrl(geoLat!, geoLng!)}
                          alt={`Map of ${job.address || "the job location"}`}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-1 left-1 flex gap-1">
                          <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" title="Open in Google Maps" className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm transition-colors hover:bg-canvas">
                            Google
                          </a>
                          <a href={appleMapsUrl} target="_blank" rel="noopener noreferrer" title="Open in Apple Maps" className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm transition-colors hover:bg-canvas">
                            Apple
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Lifecycle flow — reintroduced from the mock (reverses WEB-210). */}
                <FlowStepper status={job.status} />

                {/* Tab strip — Overview is live; the rest are visual only on this pass. */}
                <div className="flex gap-0.5 border-b border-line">
                  {TABS.map((t, i) => (
                    <span
                      key={t}
                      className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium ${
                        i === 0 ? "border-ink text-ink" : "border-transparent text-muted"
                      }`}
                    >
                      {t}
                    </span>
                  ))}
                </div>

                {/* Job description — inline-editable, renders as text (reuses job.description). */}
                <section className="rounded-xl border border-line p-4">
                  <h4 className="mb-2.5 text-[12px] font-semibold text-muted">Job description</h4>
                  <InlineField
                    value={job.description ?? ""}
                    placeholder="Add a description of the work"
                    multiline
                    onSave={async (v) => {
                      "use server";
                      await updateJobFields(id, { description: v });
                    }}
                    className="block w-full whitespace-pre-wrap text-[13px] leading-relaxed text-ink"
                  />
                </section>

                {/* Line items — the mock shows the accepted quote's line items. This page
                    doesn't load the quote breakdown (FLAGGED — data change out of scope);
                    the single Total below is the job's stored value where visible. */}
                <section className="rounded-xl border border-line p-4">
                  <h4 className="mb-2.5 text-[12px] font-semibold text-muted">Line items</h4>
                  <p className="text-[13px] text-faint">
                    Individual line items aren&apos;t loaded on this page — see the linked Quote.
                  </p>
                  {canViewMoney && job.value > 0 ? (
                    <div className="mt-2 flex items-center justify-between border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
                      <span>Total (inc. VAT)</span>
                      <span className="tabular-nums">
                        {new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(job.value)}
                      </span>
                    </div>
                  ) : null}
                </section>

                {/* Persist geocoded coords for address-only jobs (invisible). */}
                {backfill ? <BackfillJobGeo jobId={id} lat={backfill.lat} lng={backfill.lng} /> : null}
              </div>
            </Panel>

            {/* Context — Properties · Linked · Notes · Activity (functional cards). */}
            <RecordAside>
              <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
                <CollapsibleCard title="Properties">
                  <JobProperties
                    jobId={job.id}
                    staff={staff}
                    assignedTo={job.assignedTo}
                    assigneeName={assigneeName}
                    assigneeAvatar={assigneeAvatar}
                    status={job.status}
                    canViewMoney={canViewMoney}
                    customer={job.customer}
                    contacts={contacts}
                    priority={job.priority}
                    targetDate={job.targetDate}
                    scheduledAt={job.scheduledAt}
                    estimatedDuration={job.estimatedDuration}
                    labels={job.labels}
                  />
                </CollapsibleCard>

                {job.photos.length > 0 ? (
                  <CollapsibleCard title="Project photos" count={job.photos.length}>
                    <div className="grid grid-cols-3 gap-2.5">
                      {job.photos.map((src, i) => (
                        <a key={i} href={src} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`Job photo ${i + 1}`} className="h-24 w-full rounded-xl object-cover" />
                        </a>
                      ))}
                    </div>
                  </CollapsibleCard>
                ) : null}

                {linkedEmails.length > 0 ? (
                  <CollapsibleCard title="Linked emails" count={linkedEmails.length}>
                    <div className="space-y-2.5">
                      {linkedEmails.map((e) => (
                        <Link key={e.id} href="/dashboard/inbox" className="block rounded-xl border border-line bg-paper px-3.5 py-2.5 transition-colors hover:border-ink/20">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                              <span className="truncate text-[13px] font-medium text-ink">{e.subject || "(no subject)"}</span>
                            </span>
                            {e.createdAt ? (
                              <span className="shrink-0 text-[11px] text-faint">
                                {new Date(e.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                              </span>
                            ) : null}
                          </div>
                          {e.fromEmail ? <p className="mt-0.5 truncate text-[12px] text-muted">{e.fromEmail}</p> : null}
                          {e.snippet ? <p className="mt-1 line-clamp-2 text-[12px] text-faint">{e.snippet}</p> : null}
                        </Link>
                      ))}
                    </div>
                  </CollapsibleCard>
                ) : null}

                <CollapsibleCard title="Linked">
                  <JobLinks
                    jobId={job.id}
                    ownerId={job.electricianId}
                    hasQuote={access.can("create_quotes") && job.value > 0}
                    showInvoice={canViewMoney && (job.status === "invoiced" || job.status === "paid")}
                    certs={certs}
                    linkableCerts={linkableCerts}
                    linkedProject={linkedProject}
                    projects={projectOptions}
                    docs={jobDocs}
                  />
                </CollapsibleCard>

                <CollapsibleCard title="Notes" count={job.notes.length + authoredNotes.length}>
                  <JobNotes jobId={job.id} legacyNotes={job.notes} authoredNotes={authoredNotes} />
                </CollapsibleCard>

                <CollapsibleCard title="Activity" count={events.length}>
                  <JobActivity events={events} />
                </CollapsibleCard>
              </div>
            </RecordAside>
          </div>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

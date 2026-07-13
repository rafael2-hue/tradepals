import Link from "next/link";
import { Mail } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getJob, getJobEvents, getLinkedCerts, listStaff, listAccountMembers, listLinkableCerts } from "@/lib/jobs";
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
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import JobProperties from "@/components/dashboard/JobProperties";
import JobRecordMenu from "@/components/dashboard/JobRecordMenu";
import { InlineField } from "@/components/dashboard/InlineField";
import AddressField from "@/components/dashboard/AddressField";
import BackfillJobGeo from "@/components/dashboard/BackfillJobGeo";
import JobProofOfWork from "@/components/dashboard/JobProofOfWork";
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

  // WEB-385 — the job's name is its title (job_summary) ONLY; the customer name must
  // never stand in as the title (it shows in the Customer block instead).
  const displayName = job.jobSummary || "Untitled job";
  // Linked project (WEB-222) — derive the name from the projects list.
  const linkedProject = job.projectId
    ? { id: job.projectId, name: projects.find((p) => p.id === job.projectId)?.name ?? "Project" }
    : null;
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));
  const assignedMember = members.find((s) => s.id === job.assignedTo);
  const assigneeName = assignedMember?.name ?? "Unassigned";
  const assigneeAvatar = assignedMember?.avatarUrl ?? null;

  // Location (WEB-215). Prefer the stored coords; if a job has an address but no
  // coords (older free-typed addresses, e.g. manual jobs), geocode it server-side
  // so the map renders now — and persist the result once via <BackfillJobGeo>.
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
  // Open-in-Maps deep links use the street ADDRESS (Round 2) — sending coords makes
  // Google show raw lat/lng. lat/lng stay only for the static map image (the pin).
  const deepLinkQuery = job.address || (hasGeo ? `${geoLat},${geoLng}` : "");
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deepLinkQuery)}`;
  const appleMapsUrl = `https://maps.apple.com/?q=${encodeURIComponent(deepLinkQuery)}`;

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
        {/* No lifecycle stepper (WEB-210) — Status is owned by the Properties panel (WEB-188). */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pt-4 sm:gap-5">
          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
            {/* Main panel — everything inline-editable (WEB-212) */}
            <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
              <div className="space-y-6 p-5 sm:p-6">
                {/* Header region — title + value + actions, with a self-contained location
                    map in the top-right white space. The map is absolutely positioned (out
                    of flow, fixed footprint) so its size never reflows the text; the text
                    reserves right padding to clear it, and min-height keeps it from
                    overlapping the section below (WEB-215). */}
                <div className={`relative ${hasGeo && MAPBOX_TOKEN ? "min-h-[154px]" : ""}`}>
                  <div className={`space-y-6 ${hasGeo && MAPBOX_TOKEN ? "pr-[196px]" : ""}`}>
                    {/* Summary — title + value */}
                    <div className="space-y-2">
                      {/* The heading IS the job's TITLE (job_summary) — WEB-385 (reverses WEB-214,
                          which bound this to customer_name). ONLY this input sets the job's name;
                          the customer's name/phone/email/address live in the Customer block below
                          and never become the title. Editing this propagates to the breadcrumb +
                          the Schedule. Empty → "Add a title" (the job reads as "Untitled job"). */}
                      <InlineField
                        id="job-title"
                        value={job.jobSummary ?? ""}
                        placeholder="Add a title"
                        addIcon={false}
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { jobSummary: v });
                        }}
                        className="-ml-1 text-[22px] font-medium tracking-[-0.02em] text-ink"
                      />
                      {access.can("view_financials") ? (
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
                    </div>

                    {/* Actions — Refer aligns to the buttons' top baseline (items-start), not
                        centered against the buttons + helper-text column (WEB-224). */}
                    <div className="flex flex-wrap items-start gap-2">
                      <JobActions
                        jobId={job.id}
                        canMarkPaid={access.can("view_financials")}
                        canSendInvoice={access.can("view_financials") && job.value > 0 && job.status !== "paid"}
                        invoiceSent={job.status === "invoiced"}
                        isPaid={job.status === "paid"}
                        isCompleted={job.completed}
                      />
                      {access.can("pass_leads") ? <PassLead jobId={job.id} /> : null}
                    </div>
                  </div>

                  {hasGeo && MAPBOX_TOKEN ? (
                    <div className="absolute right-0 top-0">
                      <div className="relative h-[150px] w-[180px] overflow-hidden rounded-xl border border-line shadow-button">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={staticMapUrl(geoLat!, geoLng!)}
                          alt={`Map of ${job.address || "the job location"}`}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-1 left-1 flex gap-1">
                          <a
                            href={googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open in Google Maps"
                            className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm transition-colors hover:bg-canvas"
                          >
                            Google
                          </a>
                          <a
                            href={appleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open in Apple Maps"
                            className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm transition-colors hover:bg-canvas"
                          >
                            Apple
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Customer — editable */}
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Customer</h2>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    <EditRow label="Name">
                      <InlineField
                        value={job.customer}
                        placeholder="Add a name"
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { customerName: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Phone">
                      <InlineField
                        value={job.phone ?? ""}
                        placeholder="Add a phone"
                        inputType="tel"
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { customerPhone: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Email">
                      <InlineField
                        value={job.email ?? ""}
                        placeholder="Add an email"
                        inputType="email"
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { customerEmail: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Address">
                      <AddressField
                        value={job.address}
                        placeholder="Add an address"
                        onSave={async (sel) => {
                          "use server";
                          // WEB-308: a typed save has null coords — clear the old
                          // ones (BackfillJobGeo re-geocodes from the new text).
                          return await updateJobFields(id, {
                            customerAddress: sel.address,
                            customerLat: sel.lat,
                            customerLng: sel.lng,
                            customerAddressVerified: sel.lat != null,
                          });
                        }}
                      />
                    </EditRow>
                  </dl>
                </section>

                {/* Job details / original request — editable */}
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Job details</h2>
                  <InlineField
                    value={job.description ?? ""}
                    placeholder="Add a description of the work"
                    multiline
                    onSave={async (v) => {
                      "use server";
                      await updateJobFields(id, { description: v });
                    }}
                    className="block w-full whitespace-pre-wrap text-[13px] text-muted"
                  />
                </section>

                {/* Proof of work — before/after photos + what was done, under Job details (WEB-216) */}
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Proof of work</h2>
                  <JobProofOfWork jobId={job.id} entries={job.proofOfWork} />
                </section>

                {/* The map is the header thumbnail + its expand modal (Round 2) — no
                    duplicate Location block here. This invisible trigger just persists
                    geocoded coords for address-only jobs. */}
                {backfill ? <BackfillJobGeo jobId={id} lat={backfill.lat} lng={backfill.lng} /> : null}
              </div>
            </Panel>

            {/* Context — collapsible cards. Properties owns Status + the single Assignee. */}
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
                    canViewMoney={access.can("view_financials")}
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
                    showInvoice={access.can("view_financials") && (job.status === "invoiced" || job.status === "paid")}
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

function EditRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <dt className="w-16 shrink-0 text-[12px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

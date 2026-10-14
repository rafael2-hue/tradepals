import Link from "next/link";
import { ChevronDown, Mail } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getJob, getJobEvents, getLinkedCerts, listStaff, listAccountMembers, listLinkableCerts } from "@/lib/jobs";
import { JOB_STATUS_META } from "@/lib/jobs-types";
import { getQuote, QUOTE_STAGE_META } from "@/lib/quotes";
import { getInvoice, INVOICE_STATUS_META } from "@/lib/invoices";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";
import type { Quote } from "@/lib/types";
import { listJobAttachments } from "@/lib/documents";
import { getInvoiceDraftSeed, nextInvoiceNumber, todayISO } from "@/lib/invoice-draft";
import { geocodeAddress } from "@/lib/geocode";
import { updateJobFields } from "@/app/dashboard/jobs/actions";
import { listContactsLite } from "@/lib/customers";
import { listProjects } from "@/lib/projects";
import { getAuthoredNotes } from "@/lib/job-notes";
import { getLinkedEmailsForJob } from "@/lib/email-links";
import JobActions from "@/components/dashboard/JobActions";
import JobActivity from "@/components/dashboard/JobActivity";
import JobNotes from "@/components/dashboard/JobNotes";
import PassLead from "@/components/dashboard/PassLead";
import PageHeader from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { buttonClass } from "@/components/dashboard/Button";
import JobProperties from "@/components/dashboard/JobProperties";
import JobRecordMenu from "@/components/dashboard/JobRecordMenu";
import { InlineField } from "@/components/dashboard/InlineField";
import BackfillJobGeo from "@/components/dashboard/BackfillJobGeo";
import FileAttachments from "@/components/dashboard/FileAttachments";
import JobCertificates, { type JobCertRow } from "@/components/dashboard/JobCertificates";
import JobQuoteOverlay from "@/components/dashboard/JobQuoteOverlay";
import JobInvoiceOverlay from "@/components/dashboard/JobInvoiceOverlay";
import JobProofOfWork from "@/components/dashboard/JobProofOfWork";
import JobTabs from "@/components/dashboard/JobTabs";
import { JobTabsProvider } from "@/components/dashboard/JobTabsContext";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import JobPartsOrder from "@/components/dashboard/JobPartsOrder";
import { listMyBranches, getJobOrders } from "@/app/dashboard/branch/actions";
import { partsFromQuotes } from "@/lib/branch-orders";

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

/** The one section-heading token for the record's tab content (rule #5/#17). */
const SECTION = "text-[13px] font-semibold text-ink";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

/** Where a job came from, in words, for the faint line under its description. Jobs
 *  added by hand (or with no source) say nothing. */
const SOURCE_LINE: Record<string, string> = {
  phone: "Came in by phone.",
  web: "Came in through your website.",
  referral: "Came in through a referral.",
  network: "Came in through the TradePals network.",
};

function fmtDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

// A quote stores a low/high estimate band. Show a range when the two differ, else
// a single figure — matches the quotes page's `totalLabel`.
function quoteTotalLabel(q: Quote): string {
  const lo = q.total_estimate_low ?? 0;
  const hi = q.total_estimate_high ?? lo;
  return lo && hi && lo !== hi ? `${gbp(lo)} – ${gbp(hi)}` : gbp(hi || lo);
}

// The linked-certificate status (raw eicr_certificates.status) → display chip.
// We only have the one status field per cert, so "what's outstanding" is derived
// from it (no granular per-check data source on this page).
function certStatusMeta(status: string | null): { label: string; kind: "todo" | "in_progress" | "done" } {
  if (status === "completed") return { label: "Completed", kind: "done" };
  if (status === "in_progress") return { label: "In progress", kind: "in_progress" };
  return { label: "Pending", kind: "todo" };
}
function certOutstanding(status: string | null): string {
  if (status === "completed") return "Issued and complete — nothing outstanding.";
  if (status === "in_progress") return "In progress — testing schedule and client sign-off still to complete.";
  return "Not started — inspection, testing schedule and sign-off outstanding.";
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const [job, events, certs, staff, members, contacts, authoredNotes, linkableCerts, jobDocs, projects, emails, myBranches, jobOrders] =
    await Promise.all([
      getJob(id),
      getJobEvents(id),
      getLinkedCerts(id),
      listStaff(ctx), // admin-only — feeds the reassign picker
      listAccountMembers(), // all members — resolves the assignee name for everyone (WEB-271)
      listContactsLite(ctx),
      getAuthoredNotes(id, ctx.userId),
      listLinkableCerts(),
      listJobAttachments(id),
      listProjects(ctx), // feeds the Project property row (WEB-222, restored by WEB-447)
      getLinkedEmailsForJob(id), // the email(s) it came from or was linked to (WEB-190)
      listMyBranches(), // the wholesaler branch(es) parts can be ordered from (14 Oct 2026)
      getJobOrders(id),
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
  // Linked project (WEB-222) — the name derives from the projects list, as the old
  // right-rail "Linked" section did; the link itself is jobs.project_id.
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));
  const projectName = job.projectId
    ? (projectOptions.find((p) => p.id === job.projectId)?.name ?? "Project")
    : null;
  const statusMeta = JOB_STATUS_META[job.status];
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

  // Quote + Invoice tab content (read-only). WEB-413 — money is hidden server-side:
  // only fetch these when the caller can view financials, so pricing never reaches a
  // money-blind employee's payload. Both are existing read helpers (no new fetch path).
  const [quoteDetail, invoiceDetail] = canViewMoney
    ? await Promise.all([getQuote(ctx, id), getInvoice(ctx, id)])
    : [null, null];
  // WEB-446 — the Invoice tab's create/send overlay seeds from the same helper the
  // full-page builder uses, so both surfaces draft the identical invoice.
  const invoiceSeed = canViewMoney
    ? await getInvoiceDraftSeed(id, await nextInvoiceNumber(ctx.userId), todayISO())
    : null;
  const quoteForDisplay: Quote | null = quoteDetail?.official ?? quoteDetail?.estimate ?? null;
  const quoteLineItems = quoteForDisplay?.line_items ?? [];
  const quoteMaterials = quoteForDisplay?.materials ?? [];
  // Invoice amount: the real invoice row when one exists, else the job's quoted value
  // shown as the draft amount due (mirrors the mock's "Draft" invoice state).
  const invoiceAmount = invoiceDetail?.amount ?? job.value;
  const invoiceStatusMeta = invoiceDetail
    ? INVOICE_STATUS_META[invoiceDetail.status]
    : { label: "Draft", kind: "todo" as const };
  const invoiceSettled = invoiceDetail?.status === "paid" || invoiceDetail?.status === "refunded";
  const quoteSubtitle = quoteDetail
    ? `${QUOTE_STAGE_META[quoteDetail.stage].label}${quoteDetail.createdAt ? ` · created ${fmtDate(quoteDetail.createdAt)}` : ""}`
    : "";
  const invoiceSubtitle = invoiceDetail
    ? [invoiceDetail.sentAt ? `Sent ${fmtDate(invoiceDetail.sentAt)}` : "Not sent yet", invoiceDetail.paidAt ? `paid ${fmtDate(invoiceDetail.paidAt)}` : null]
        .filter(Boolean)
        .join(" · ")
    : "Draft · not sent yet";

  // The Certificate tab's rows, prepared server-side (meta lookup + status copy) so the
  // client island that owns link/unlink stays presentational.
  const certRows: JobCertRow[] = certs.map((c) => {
    const meta = CERT_TYPE_META[c.type.toLowerCase() as CertType];
    return {
      id: c.id,
      label: meta?.label ?? c.type,
      full: meta?.full ?? "Electrical certificate",
      status: certStatusMeta(c.status),
      outstanding: certOutstanding(c.status),
    };
  });

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RealtimeRefresh
        subs={[
          { table: "jobs", filter: `id=eq.${id}` },
          { table: "job_notes", filter: `job_id=eq.${id}` },
          { table: "job_events", filter: `job_id=eq.${id}` },
        ]}
      />
      <PageHeader
        breadcrumb={[{ label: "Workspace" }, { label: "Jobs", href: "/dashboard/jobs" }, { label: displayName }]}
        title={displayName}
        mobileTitle={false}
        actions={<JobRecordMenu jobId={job.id} />}
      />

      {/* WEB-446 — ONE centre column, directly on the canvas: no inner card (rule #17)
          and no right-hand rail. The record head stays fixed above the tab row; only the
          tab's content changes beneath it. */}
      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pt-5 sm:mx-0 sm:px-0">
        {/* Record head — title · status · star · Value · actions · map (unchanged). */}
        <div className={`relative ${showMap ? "min-h-[154px]" : ""}`}>
          <div className={`space-y-3.5 ${showMap ? "pr-[200px]" : ""}`}>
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
                className="-ml-1 text-[17px] font-semibold tracking-[-0.01em] text-ink max-lg:text-[20px]"
              />
              <StatusBadge kind={statusMeta.kind} label={statusMeta.label} tint={statusMeta.tint} />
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
              <JobPartsOrder
                jobId={job.id}
                jobTitle={displayName}
                jobDescription={job.description ?? ""}
                parts={partsFromQuotes(quoteDetail?.official, quoteDetail?.estimate)}
                branches={myBranches}
                orders={jobOrders}
              />
            </div>
          </div>

          {showMap ? (
            <div className="absolute right-0 top-0 hidden sm:block">
              <div className="relative h-[150px] w-[180px] overflow-hidden rounded-lg border border-line shadow-button">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={staticMapUrl(geoLat!, geoLng!)}
                  alt={`Map of ${job.address || "the job location"}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-1 left-1 flex gap-1">
                  <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" title="Open in Google Maps" className="rounded-md bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink backdrop-blur-sm transition-colors hover:bg-canvas">
                    Google
                  </a>
                  <a href={appleMapsUrl} target="_blank" rel="noopener noreferrer" title="Open in Apple Maps" className="rounded-md bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink backdrop-blur-sm transition-colors hover:bg-canvas">
                    Apple
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* The tab row — Overview · Quote · Invoice · Certificate · Photos · Notes. */}
        <div className="mt-5">
          <JobTabsProvider>
            <JobTabs
              /* Overview = Properties + Job description, nothing else (WEB-446). The
                 Quote / Invoice / Certificate / Photos / Notes tabs ARE the links, so the
                 old "Linked" section was duplicate navigation and is gone. */
              overview={
                <div className="space-y-7">
                  <section>
                    <h3 className={SECTION}>Details</h3>
                    <div className="mt-2.5">
                      {/* Inline-editable exactly as before (WEB-210/212) — only the flow
                          changed: 3 columns across the canvas, not a 360px rail. */}
                      <JobProperties
                        layout="columns"
                        jobId={job.id}
                        staff={staff}
                        assignedTo={job.assignedTo}
                        assigneeName={assigneeName}
                        assigneeAvatar={assigneeAvatar}
                        status={job.status}
                        canViewMoney={canViewMoney}
                        customer={job.customer}
                        contacts={contacts}
                        projectId={job.projectId}
                        projectName={projectName}
                        projects={projectOptions}
                        priority={job.priority}
                        targetDate={job.targetDate}
                        scheduledAt={job.scheduledAt}
                        estimatedDuration={job.estimatedDuration}
                        labels={job.labels}
                      />
                    </div>
                  </section>

                  <section>
                    <h3 className={SECTION}>Description</h3>
                    <div className="mt-2.5 max-w-[95ch]">
                      <InlineField
                        value={job.description ?? ""}
                        placeholder="Add a description of the work"
                        multiline
                        onSave={async (v) => {
                          "use server";
                          await updateJobFields(id, { description: v });
                        }}
                        className="block w-full whitespace-pre-wrap text-[13px] leading-relaxed text-muted"
                      />
                    </div>
                  </section>
                  {SOURCE_LINE[(job.source ?? "").toLowerCase()] ? (
                    <p className="text-[12px] text-faint">{SOURCE_LINE[(job.source ?? "").toLowerCase()]}</p>
                  ) : null}
                  {/* The email(s) the job came from or was linked to — each opens its
                      conversation in the Inbox (attachments and all). */}
                  {emails.length ? (
                    <ul className="space-y-1">
                      {emails.map((e) => (
                        <li key={e.id} className="flex min-w-0 items-center gap-1.5 text-[12px] text-faint">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span className="shrink-0">From an email:</span>
                          {e.threadId ? (
                            <Link
                              href={`/dashboard/inbox?open=${encodeURIComponent(`mail:${e.threadId}`)}`}
                              className="min-w-0 truncate text-muted underline-offset-2 hover:text-ink hover:underline"
                            >
                              {e.subject?.trim() || "(no subject)"}
                            </Link>
                          ) : (
                            <span className="min-w-0 truncate text-muted">{e.subject?.trim() || "(no subject)"}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              }
              quote={
                !canViewMoney ? (
                  <p className="text-[13px] text-faint">Quote pricing isn&apos;t available on your account.</p>
                ) : (
                  <div className="max-w-[95ch] space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className={SECTION}>Quote</h3>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          {quoteForDisplay && quoteDetail ? quoteSubtitle : "No quote on this job yet."}
                        </p>
                      </div>
                      {quoteDetail && quoteForDisplay ? (
                        <span className="flex shrink-0 items-center gap-2">
                          <StatusBadge {...QUOTE_STAGE_META[quoteDetail.stage]} size="sm" />
                          {quoteDetail.invoiced ? <StatusBadge kind="done" label="Invoiced" size="sm" /> : null}
                        </span>
                      ) : null}
                    </div>

                    {quoteForDisplay?.job_summary ? (
                      <p className="text-[13px] text-muted">{quoteForDisplay.job_summary}</p>
                    ) : null}

                    {quoteLineItems.length > 0 ? (
                      <div>
                        <p className="mb-1 text-[11.5px] font-medium text-faint">Labour</p>
                        {quoteLineItems.map((li, i) => (
                          <div key={i} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                            <span className="min-w-0 truncate text-ink">{li.description}</span>
                            <span className="flex shrink-0 items-center gap-4">
                              <span className="text-faint">{li.estimated_hours ? `${li.estimated_hours}h` : ""}</span>
                              <span className="tabular-nums font-medium text-ink">{li.estimated_cost ? gbp(li.estimated_cost) : "—"}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {quoteMaterials.length > 0 ? (
                      <div>
                        <p className="mb-1 text-[11.5px] font-medium text-faint">Materials</p>
                        {quoteMaterials.map((m, i) => (
                          <div key={i} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                            <span className="min-w-0 truncate text-ink">{m.name}</span>
                            <span className="flex shrink-0 items-center gap-4">
                              <span className="text-faint">{m.quantity ? `×${m.quantity}` : ""}</span>
                              <span className="tabular-nums font-medium text-ink">{m.estimated_cost ? gbp(m.estimated_cost) : "—"}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {quoteForDisplay ? (
                      <div className="flex items-center justify-between border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
                        <span>Total</span>
                        <span className="tabular-nums">{quoteTotalLabel(quoteForDisplay)}</span>
                      </div>
                    ) : null}

                    {quoteForDisplay?.notes ? <p className="text-[13px] text-muted">{quoteForDisplay.notes}</p> : null}

                    {/* The create/edit-and-send overlay launches from here (WEB-446). */}
                    <div className="flex flex-wrap items-center gap-2">
                      {access.can("create_quotes") ? (
                        <JobQuoteOverlay
                          jobId={job.id}
                          seed={quoteForDisplay}
                          customer={job.customer}
                          phone={quoteDetail?.phone ?? null}
                          email={quoteDetail?.email ?? null}
                          address={job.address ?? ""}
                          hasQuote={!!quoteForDisplay}
                        />
                      ) : null}
                      {quoteForDisplay ? (
                        <>
                          <Link href={`/dashboard/quotes/${id}`} className={buttonClass("utility")}>
                            Open full quote
                          </Link>
                          <a href={`/pdf/quote/${id}`} target="_blank" rel="noopener noreferrer" className={buttonClass("utility")}>
                            View PDF
                          </a>
                        </>
                      ) : null}
                    </div>
                  </div>
                )
              }
              invoice={
                !canViewMoney ? (
                  <p className="text-[13px] text-faint">Invoice details aren&apos;t available on your account.</p>
                ) : (
                  <div className="max-w-[95ch] space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className={SECTION}>Invoice</h3>
                        <p className="mt-0.5 text-[11.5px] text-muted">{invoiceSubtitle}</p>
                      </div>
                      <StatusBadge {...invoiceStatusMeta} size="sm" />
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] text-faint">Amount due</span>
                      <span className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-brand-600">{gbp(invoiceAmount)}</span>
                    </div>
                    {invoiceDetail?.payUrl ? <p className="text-right text-[11.5px] text-faint">Pay link active</p> : null}

                    <div className="flex flex-wrap items-center gap-2">
                      {invoiceSettled ? (
                        <Link href={`/dashboard/invoices/${id}`} className={buttonClass("utility")}>
                          View invoice
                        </Link>
                      ) : invoiceSeed ? (
                        <JobInvoiceOverlay
                          jobId={job.id}
                          seed={invoiceSeed}
                          label={invoiceDetail ? "Resend invoice" : "Send invoice"}
                        />
                      ) : null}
                      {invoiceDetail ? (
                        <a href={`/dashboard/invoices/${id}/pdf`} target="_blank" rel="noopener noreferrer" className={buttonClass("utility")}>
                          Download PDF
                        </a>
                      ) : null}
                    </div>
                  </div>
                )
              }
              certificate={<JobCertificates jobId={job.id} certs={certRows} linkableCerts={linkableCerts} />}
              photos={
                <div className="space-y-6">
                  {job.photos.length > 0 ? (
                    <div>
                      <p className="mb-2.5 text-[11.5px] font-medium text-faint">Site photos · {job.photos.length}</p>
                      <div className="grid max-w-3xl grid-cols-3 gap-3">
                        {job.photos.map((src, i) => (
                          <a key={i} href={src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-line">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt={`Job photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <p className="mb-2.5 text-[11.5px] font-medium text-faint">Proof of work</p>
                    <JobProofOfWork jobId={job.id} entries={job.proofOfWork} />
                  </div>

                  {/* Attachments — rehomed from the deleted "Linked" section: images, PDFs
                      and receipts are files on the job, so Photos is where they belong. */}
                  <div>
                    <p className="mb-2 text-[11.5px] font-medium text-faint">
                      Attachments{jobDocs.length ? ` · ${jobDocs.length}` : ""}
                    </p>
                    <FileAttachments ownerId={job.electricianId} jobId={job.id} docs={jobDocs} />
                  </div>
                </div>
              }
              notes={
                <div className="max-w-[95ch]">
                  <JobNotes jobId={job.id} legacyNotes={job.notes} authoredNotes={authoredNotes} />
                  {/* What happened to the job and when — folded away under the notes. */}
                  {events.length > 0 ? (
                    <details className="group mt-8">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full py-1 text-[13px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                        History
                        <ChevronDown className="h-3.5 w-3.5 text-faint transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-3">
                        <JobActivity events={events} />
                      </div>
                    </details>
                  ) : null}
                </div>
              }
            />
          </JobTabsProvider>
        </div>

        {/* Persist geocoded coords for address-only jobs (invisible). */}
        {backfill ? <BackfillJobGeo jobId={id} lat={backfill.lat} lng={backfill.lng} /> : null}
      </div>
    </div>
  );
}

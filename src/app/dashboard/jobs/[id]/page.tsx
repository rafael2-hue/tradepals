import Link from "next/link";
import { Mail, Star, ShieldCheck } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getJob, getJobEvents, getLinkedCerts, listStaff, listAccountMembers, listLinkableCerts } from "@/lib/jobs";
import { JOB_STATUS_META } from "@/lib/jobs-types";
import { getQuote, QUOTE_STAGE_META } from "@/lib/quotes";
import { getInvoice, INVOICE_STATUS_META } from "@/lib/invoices";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";
import type { Quote } from "@/lib/types";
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
import JobProofOfWork from "@/components/dashboard/JobProofOfWork";
import JobTabs from "@/components/dashboard/JobTabs";
import { JobTabsProvider } from "@/components/dashboard/JobTabsContext";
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

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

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

function quoteTotal(q: Quote): number {
  return q.total_estimate_high || q.total_estimate_low || 0;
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

  // Quote + Invoice tab content (read-only). WEB-413 — money is hidden server-side:
  // only fetch these when the caller can view financials, so pricing never reaches a
  // money-blind employee's payload. Both are existing read helpers (no new fetch path).
  const [quoteDetail, invoiceDetail] = canViewMoney
    ? await Promise.all([getQuote(ctx, id), getInvoice(ctx, id)])
    : [null, null];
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
          <JobTabsProvider>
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

                {/* Functional tabs (WEB-425) — each panel is server-rendered here with
                    real job data and toggled client-side by <JobTabs>. The record header
                    above (title/status/value/actions/map) stays fixed across tabs. */}
                <JobTabs
                  overview={
                    <div className="space-y-4">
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

                      {/* Line items — the job's quote breakdown (read-only). Money-gated. */}
                      {canViewMoney ? (
                        <section className="rounded-xl border border-line p-4">
                          <h4 className="mb-2.5 text-[12px] font-semibold text-muted">Line items</h4>
                          {quoteLineItems.length > 0 ? (
                            <>
                              {quoteLineItems.map((li, i) => (
                                <div key={i} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                                  <span className="min-w-0 truncate text-ink">{li.description}</span>
                                  <span className="shrink-0 tabular-nums font-medium text-ink">
                                    {li.estimated_cost ? gbp(li.estimated_cost) : "—"}
                                  </span>
                                </div>
                              ))}
                              {quoteForDisplay ? (
                                <div className="mt-2 flex items-center justify-between border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
                                  <span>Total</span>
                                  <span className="tabular-nums">{quoteTotalLabel(quoteForDisplay)}</span>
                                </div>
                              ) : null}
                            </>
                          ) : job.value > 0 ? (
                            <div className="flex items-center justify-between text-[13px] font-semibold text-ink">
                              <span>Total</span>
                              <span className="tabular-nums">{gbp(job.value)}</span>
                            </div>
                          ) : (
                            <p className="text-[13px] text-faint">No line items on this job yet — see the linked Quote.</p>
                          )}
                        </section>
                      ) : null}
                    </div>
                  }
                  quote={
                    !canViewMoney ? (
                      <p className="text-[13px] text-faint">Quote pricing isn&apos;t available on your account.</p>
                    ) : quoteForDisplay && quoteDetail ? (
                      <section className="rounded-xl border border-line p-4">
                        <div className="mb-3 flex items-start justify-between gap-3 border-b border-line pb-3">
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-ink">Quote</div>
                            <div className="mt-0.5 text-[11.5px] text-muted">{quoteSubtitle}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <StatusBadge {...QUOTE_STAGE_META[quoteDetail.stage]} />
                            {quoteDetail.invoiced ? <StatusBadge kind="done" label="Invoiced" /> : null}
                          </div>
                        </div>

                        {quoteForDisplay.job_summary ? (
                          <p className="mb-3 text-[13px] text-muted">{quoteForDisplay.job_summary}</p>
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
                          <div className="mt-3">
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

                        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
                          <span>Total</span>
                          <span className="tabular-nums">{quoteTotalLabel(quoteForDisplay)}</span>
                        </div>

                        {quoteForDisplay.notes ? (
                          <p className="mt-3 border-t border-line pt-3 text-[13px] text-muted">{quoteForDisplay.notes}</p>
                        ) : null}

                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                          <Link href={`/dashboard/quotes/${id}`} className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                            Open full quote
                          </Link>
                          <a href={`/pdf/quote/${id}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                            View PDF
                          </a>
                        </div>
                      </section>
                    ) : (
                      <p className="text-[13px] text-faint">No quote on this job yet.</p>
                    )
                  }
                  invoice={
                    !canViewMoney ? (
                      <p className="text-[13px] text-faint">Invoice details aren&apos;t available on your account.</p>
                    ) : (
                      <section className="rounded-xl border border-line p-4">
                        <div className="mb-3 flex items-start justify-between gap-3 border-b border-line pb-3">
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-ink">Invoice</div>
                            <div className="mt-0.5 text-[11.5px] text-muted">{invoiceSubtitle}</div>
                          </div>
                          <StatusBadge {...invoiceStatusMeta} />
                        </div>

                        {/* Amount due — money figure in the blue accent (money-only), per the mock. */}
                        <div className="flex items-baseline justify-between">
                          <span className="text-[13px] text-faint">Amount due</span>
                          <span className="text-[22px] font-semibold tracking-[-0.02em] text-brand-600 tabular-nums">{gbp(invoiceAmount)}</span>
                        </div>
                        {invoiceDetail?.payUrl ? (
                          <p className="mt-1 text-right text-[11.5px] text-faint">Pay link active</p>
                        ) : null}

                        {/* Send affordance — money-moving, blue. Navigates to the existing
                            invoice editor; this tab performs no mutation itself. */}
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                          {invoiceSettled ? (
                            <Link href={`/dashboard/invoices/${id}`} className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                              View invoice
                            </Link>
                          ) : (
                            <Link href={`/dashboard/invoices/new?job=${id}`} className="rounded-lg bg-brand-500 px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-600">
                              {invoiceDetail ? "Resend invoice" : "Send invoice"}
                            </Link>
                          )}
                          {invoiceDetail ? (
                            <a href={`/dashboard/invoices/${id}/pdf`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                              Download PDF
                            </a>
                          ) : null}
                        </div>
                      </section>
                    )
                  }
                  certificate={
                    certs.length > 0 ? (
                      <div className="space-y-4">
                        {certs.map((c) => {
                          const meta = CERT_TYPE_META[c.type.toLowerCase() as CertType];
                          const st = certStatusMeta(c.status);
                          return (
                            <section key={c.id} className="rounded-xl border border-line p-4">
                              <div className="mb-3 flex items-start justify-between gap-3 border-b border-line pb-3">
                                <div className="min-w-0">
                                  <div className="text-[13px] font-semibold text-ink">{meta?.label ?? c.type} · Certificate</div>
                                  <div className="mt-0.5 text-[11.5px] text-muted">{meta?.full ?? "Electrical certificate"}</div>
                                </div>
                                <StatusBadge kind={st.kind} label={st.label} />
                              </div>
                              <p className="text-[10.5px] font-semibold uppercase tracking-[0.03em] text-faint">Outstanding before issue</p>
                              <p className="mt-1.5 text-[13px] text-muted">{certOutstanding(c.status)}</p>
                              <div className="mt-4 border-t border-line pt-3">
                                <Link href={`/dashboard/certificates/${c.id}`} className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                                  Open certificate
                                </Link>
                              </div>
                            </section>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-line p-6 text-center">
                        <ShieldCheck className="mx-auto mb-2 h-5 w-5 text-faint" strokeWidth={1.7} />
                        <p className="text-[13px] font-medium text-ink">No certificate linked yet</p>
                        <p className="mt-1 text-[12px] text-faint">Attach one from the Linked panel on the right.</p>
                      </div>
                    )
                  }
                  photos={
                    <div className="space-y-5">
                      {job.photos.length > 0 ? (
                        <div>
                          <p className="mb-2.5 text-[11.5px] font-medium text-faint">Site photos · {job.photos.length}</p>
                          <div className="grid grid-cols-3 gap-3">
                            {job.photos.map((src, i) => (
                              <a key={i} href={src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line">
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
                    </div>
                  }
                  activity={
                    <section className="rounded-xl border border-line p-4">
                      <h4 className="mb-2.5 text-[12px] font-semibold text-muted">Activity</h4>
                      <JobActivity events={events} />
                    </section>
                  }
                />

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
          </JobTabsProvider>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

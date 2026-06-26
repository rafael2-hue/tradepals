import Link from "next/link";
import { FileText, Receipt, ShieldCheck, MapPin, Mail } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import {
  getJob,
  getJobEvents,
  getLinkedCerts,
  listStaff,
  JOB_STATUS_META,
} from "@/lib/jobs";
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
import { StatusBadge } from "@/components/dashboard/StatusBadge";

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

const PIPELINE = ["new", "quoted", "invoiced", "completed", "paid"] as const;
const PIPELINE_LABEL: Record<(typeof PIPELINE)[number], string> = {
  new: "New",
  quoted: "Quoted",
  invoiced: "Invoiced",
  completed: "Completed",
  paid: "Paid",
};

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
function staticMapUrl(lat: number, lng: number): string {
  return (
    `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/` +
    `pin-s+007aff(${lng},${lat})/${lng},${lat},14,0/640x280@2x` +
    `?access_token=${MAPBOX_TOKEN}`
  );
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const [job, events, certs, staff, contacts, linkedEmails, authoredNotes] = await Promise.all([
    getJob(id),
    getJobEvents(id),
    getLinkedCerts(id),
    listStaff(ctx),
    listContactsLite(ctx),
    getLinkedEmailsForJob(id),
    getAuthoredNotes(id, ctx.userId),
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

  const chip = JOB_STATUS_META[job.status];
  const reached = (stage: (typeof PIPELINE)[number]): boolean => {
    switch (stage) {
      case "new":
        return true;
      case "quoted":
        return job.status !== "new" && job.status !== "cancelled";
      case "invoiced":
        return job.status === "invoiced" || job.status === "paid";
      case "completed":
        return job.completed || job.status === "completed" || job.status === "paid";
      case "paid":
        return job.status === "paid";
    }
  };

  const hasOriginal = !!(job.description || job.jobSummary);
  const assigneeName = staff.find((s) => s.id === job.assignedTo)?.name ?? "Unassigned";

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RecordDetailsProvider>
      <PageHeader
        breadcrumb={[
          { label: "Workspace" },
          { label: "Jobs", href: "/dashboard/jobs" },
          { label: job.customer },
        ]}
        title={job.customer}
        titleAccessory={
          <>
            <StatusBadge {...chip} />
            <span className="text-[13px] capitalize text-faint">{job.source} job</span>
          </>
        }
        actions={<OpenDetailsToggle />}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden pt-4 sm:gap-5">
        {/* Pipeline progress */}
        <div className="flex shrink-0 items-center gap-1.5">
          {PIPELINE.map((stage) => (
            <div key={stage} className="flex-1">
              <div className={`h-1.5 rounded-full ${reached(stage) ? "bg-brand-500" : "bg-line"}`} />
              <p className={`mt-1.5 text-[11px] ${reached(stage) ? "text-ink" : "text-faint"}`}>
                {PIPELINE_LABEL[stage]}
              </p>
            </div>
          ))}
        </div>

        {/* Two panels — each scrolls independently */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
        {/* Main panel */}
        <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
          <div className="space-y-6 p-5 sm:p-6">
            {access.can("view_financials") ? (
              <div>
                <p className="text-[13px] text-faint">Value</p>
                <p className="mt-1 text-[22px] font-medium tracking-[-0.02em] text-ink">
                  {job.value ? gbp(job.value) : "—"}
                </p>
              </div>
            ) : null}

            <JobActions
              jobId={job.id}
              assignedTo={job.assignedTo}
              staff={staff}
              isAdmin={access.isAdmin}
              canMarkPaid={access.can("view_financials")}
              canSendInvoice={access.can("view_financials") && job.value > 0 && job.status !== "paid"}
              invoiceSent={job.status === "invoiced"}
              isPaid={job.status === "paid"}
              isCompleted={job.completed}
            />

            {access.can("pass_leads") ? <PassLead jobId={job.id} /> : null}

            <section>
              <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
              <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field label="Name" value={job.customer} />
                <Field label="Phone" value={job.phone || "—"} />
                <Field label="Email" value={job.email || "—"} />
                <Field label="Address" value={job.address || "—"} />
              </dl>
            </section>

            {job.lat != null && job.lng != null && MAPBOX_TOKEN ? (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold text-ink">Location</h2>
                <div className="overflow-hidden rounded-2xl border border-line">
                  <a
                    href={`https://www.google.com/maps?q=${job.lat},${job.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={staticMapUrl(job.lat, job.lng)}
                      alt={`Map of ${job.address || "the job location"}`}
                      className="h-[200px] w-full object-cover"
                    />
                  </a>
                  <div className="flex items-center gap-2 px-4 py-3">
                    <MapPin className="h-4 w-4 shrink-0 text-faint" />
                    <p className="text-[13px] text-muted">{job.address || "Pinned location"}</p>
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </Panel>

        {/* Context — separate collapsible cards (WEB-116) */}
        <RecordAside>
        <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
            <CollapsibleCard title="Properties">
              <JobProperties
                jobId={job.id}
                staff={staff}
                assignedTo={job.assignedTo}
                assigneeName={assigneeName}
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
            {hasOriginal ? (
              <CollapsibleCard title="Original request">
                {job.description ? <p className="text-[13px] italic text-muted">“{job.description}”</p> : null}
                {job.jobSummary ? <p className="mt-3 text-[13px] text-ink">{job.jobSummary}</p> : null}
              </CollapsibleCard>
            ) : null}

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
                    <Link
                      key={e.id}
                      href="/dashboard/inbox"
                      className="block rounded-xl border border-line bg-paper px-3.5 py-2.5 transition-colors hover:border-ink/20"
                    >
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
              <div className="flex flex-wrap gap-2.5">
                <LinkChip href="/dashboard/quotes" icon={FileText} label="Quote" />
                {job.status === "invoiced" || job.status === "paid" ? (
                  <LinkChip href="/dashboard/invoices" icon={Receipt} label="Invoice" />
                ) : null}
                {certs.map((c) => (
                  <LinkChip
                    key={c.id}
                    href="/dashboard/certificates"
                    icon={ShieldCheck}
                    label={`${c.type}${c.status === "completed" ? " ✓" : ""}`}
                  />
                ))}
              </div>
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[13px] text-ink">{value}</dd>
    </div>
  );
}

function LinkChip({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof FileText;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
    >
      <Icon className="h-4 w-4" strokeWidth={2} />
      {label}
    </Link>
  );
}

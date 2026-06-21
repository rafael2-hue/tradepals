import Link from "next/link";
import { ArrowLeft, FileText, Receipt, ShieldCheck, MapPin } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import {
  getJob,
  getJobEvents,
  getLinkedCerts,
  listStaff,
  JOB_STATUS_META,
} from "@/lib/jobs";
import JobActions from "@/components/dashboard/JobActions";
import JobActivity from "@/components/dashboard/JobActivity";
import JobNotes from "@/components/dashboard/JobNotes";
import PassLead from "@/components/dashboard/PassLead";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import Panel from "@/components/dashboard/Panel";
import { TYPE } from "@/lib/type-scale";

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

  const [job, events, certs, staff] = await Promise.all([
    getJob(id),
    getJobEvents(id),
    getLinkedCerts(id),
    listStaff(ctx),
  ]);

  if (!job) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/jobs" className="text-[14px] text-brand-600 hover:underline">
          ← Back to jobs
        </Link>
        <p className="mt-6 text-[15px] text-muted">Job not found, or you don&apos;t have access to it.</p>
      </div>
    );
  }

  const chip = JOB_STATUS_META[job.status];
  const reached = (stage: (typeof PIPELINE)[number]): boolean => {
    switch (stage) {
      case "new":
        return true;
      case "quoted":
        return job.status !== "new" || job.completed;
      case "invoiced":
        return job.status === "invoiced" || job.status === "paid";
      case "completed":
        return job.completed || job.status === "paid";
      case "paid":
        return job.status === "paid";
    }
  };

  const hasOriginal = !!(job.description || job.jobSummary);
  const assigneeName = staff.find((s) => s.id === job.assignedTo)?.name ?? "Unassigned";

  return (
    // Tinted canvas — fixed; never scrolls. Panels float on it.
    <div className="flex h-full flex-col gap-4 overflow-hidden p-4 sm:gap-5 sm:p-6">
      {/* Header — sits on the canvas */}
      <div className="shrink-0">
        <Link
          href="/dashboard/jobs"
          className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Pipeline
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className={`${TYPE.pageTitle} text-ink`}>{job.customer}</h1>
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
          <span className="text-[13px] capitalize text-faint">{job.source} job</span>
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          {PIPELINE.map((stage) => (
            <div key={stage} className="flex-1">
              <div className={`h-1.5 rounded-full ${reached(stage) ? "bg-brand-500" : "bg-line"}`} />
              <p className={`mt-1.5 text-[11px] ${reached(stage) ? "text-ink" : "text-faint"}`}>
                {PIPELINE_LABEL[stage]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Two panels — each scrolls independently */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
        {/* Main panel */}
        <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
          <div className="space-y-6 p-5 sm:p-6">
            {access.can("view_financials") ? (
              <div>
                <p className="text-[13px] text-faint">Value</p>
                <p className="mt-1 text-[30px] font-medium tracking-[-0.02em] text-ink">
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
              <h2 className="text-[15px] font-semibold text-ink">Customer</h2>
              <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field label="Name" value={job.customer} />
                <Field label="Phone" value={job.phone || "—"} />
                <Field label="Email" value={job.email || "—"} />
                <Field label="Address" value={job.address || "—"} />
              </dl>
            </section>

            {job.lat != null && job.lng != null && MAPBOX_TOKEN ? (
              <section>
                <h2 className="mb-3 text-[15px] font-semibold text-ink">Location</h2>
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

        {/* Context panel */}
        <Panel className="shrink-0 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
          <div className="divide-y divide-line px-5">
            <CollapsibleCard title="Properties">
              <dl className="space-y-2.5">
                <PropRow label="Status">
                  <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
                </PropRow>
                <PropRow label="Priority">
                  <span className="text-[13px] text-faint">—</span>
                </PropRow>
                <PropRow label="Target date">
                  <span className="text-[13px] text-faint">—</span>
                </PropRow>
                <PropRow label="Assignee">
                  <span className="text-[13px] text-ink">{assigneeName}</span>
                </PropRow>
                <PropRow label="Customer">
                  <span className="text-[13px] text-ink">{job.customer}</span>
                </PropRow>
                <PropRow label="Labels">
                  <span className="text-[13px] text-faint">—</span>
                </PropRow>
              </dl>
            </CollapsibleCard>
            {hasOriginal ? (
              <CollapsibleCard title="Original request">
                {job.description ? <p className="text-[14px] italic text-muted">“{job.description}”</p> : null}
                {job.jobSummary ? <p className="mt-3 text-[14px] text-ink">{job.jobSummary}</p> : null}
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

            <CollapsibleCard title="Notes" count={job.notes.length}>
              <JobNotes jobId={job.id} notes={job.notes} />
            </CollapsibleCard>

            <CollapsibleCard title="Activity" count={events.length}>
              <JobActivity events={events} />
            </CollapsibleCard>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[14px] text-ink">{value}</dd>
    </div>
  );
}

function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[13px] text-faint">{label}</dt>
      <dd className="text-right">{children}</dd>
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

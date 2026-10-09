import Link from "next/link";
import { notFound } from "next/navigation";
import Page from "@/components/dashboard/Page";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { JOB_STATUS_META } from "@/lib/jobs-types";
import { DEMO_CTX, demoJobs } from "@/lib/demo-data";
import { deriveAccess } from "@/lib/access";

export const dynamic = "force-dynamic";

/**
 * Demo job record — the mirror of `/dashboard/jobs/[id]`.
 *
 * ── Why this exists ─────────────────────────────────────────────────────────
 * The homepage is now the live demo (see `components/marketing/DemoEmbed`), and
 * the first thing anyone does on a jobs table is click a job. Before this page,
 * that click fell through to `/demo/[...rest]` and hit the "this part is in the
 * full app" sign-up card — four seconds in, on the one surface that is meant to
 * sell the product by working. Now the click opens a record.
 *
 * ── What it is, and what it deliberately is NOT ─────────────────────────────
 * The real record (518 lines) reads a job, its quote, its invoice, its linked
 * certificates, attachments, notes, activity and a geocoded map out of Supabase,
 * and writes back through server actions. None of that exists for a fixture, and
 * faking all of it would mean inventing a second data layer that drifts from the
 * real one.
 *
 * So this is the **read-only shape of the record**: the same shell, breadcrumb,
 * status treatment and property grid, filled from the same `demoJobs()` fixture
 * the table above it uses — no separate seed to fall out of sync. Everything that
 * needs an account says so plainly rather than showing a dead control.
 *
 * ⚠️ Do NOT add fake editing here. A control that looks live and does nothing is
 * worse than an honest one that says it needs an account — and money figures must
 * keep honouring `view_financials` (below), exactly as the real record does.
 */

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** One label/value row in the properties grid. */
function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11.5px] font-medium text-faint">{label}</span>
      <span className="text-[13px] font-medium text-ink">{children}</span>
    </div>
  );
}

const SECTION = "text-[13px] font-semibold text-ink";

export default async function DemoJobRecord({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = demoJobs().find((j) => j.id === id);
  if (!job) notFound();

  // The demo runs as the owner, but read money through the same gate the real
  // record uses so this page can never become the one place a value leaks.
  const access = deriveAccess(DEMO_CTX);
  const canViewMoney = access.can("view_financials");

  const status = JOB_STATUS_META[job.status];

  return (
    <Page
      breadcrumb={[
        { label: "Workspace" },
        { label: "Jobs", href: "/demo/jobs" },
        { label: job.jobSummary },
      ]}
      title={job.jobSummary}
      titleAccessory={<StatusBadge {...status} />}
    >
      <div className="space-y-8 pb-10">
        {/* Headline: who it's for, where, and what it's worth. */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            {canViewMoney ? (
              <span className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
                {gbp(job.value)}
              </span>
            ) : null}
            <span className="text-[13px] text-muted">
              {job.customer} · {job.address}
            </span>
          </div>
          {job.labels.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {job.labels.map((l) => (
                <span
                  key={l}
                  className="rounded-lg bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-muted"
                >
                  {l}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        {/* Properties — the same fields the real record shows down its left column. */}
        <section className="space-y-3">
          <h2 className={SECTION}>Properties</h2>
          <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            <Prop label="Status">
              <StatusBadge {...status} size="sm" />
            </Prop>
            <Prop label="Customer">{job.customer}</Prop>
            <Prop label="Address">{job.address}</Prop>
            <Prop label="Assignee">{job.assignedName || "Unassigned"}</Prop>
            <Prop label="Scheduled">{fmtDateTime(job.scheduledAt)}</Prop>
            <Prop label="Duration">{fmtDuration(job.estimatedDuration)}</Prop>
            <Prop label="Source">{job.source}</Prop>
            <Prop label="Created">{fmtDateTime(job.createdAt)}</Prop>
            {canViewMoney ? <Prop label="Value">{gbp(job.value)}</Prop> : null}
            <Prop label="Paid">{job.paid ? "Yes" : "Not yet"}</Prop>
          </div>
        </section>

        {/* The honest boundary. Everything below needs a real account and real
            data, so it is described rather than mocked up as dead controls. */}
        <section className="space-y-3">
          <h2 className={SECTION}>The rest of the record</h2>
          <p className="max-w-2xl text-[13px] leading-relaxed text-muted">
            On your own jobs this record also carries the quote, the invoice and its payment
            status, linked certificates, photos, parts, notes and a full activity trail — all
            editable in place, and shared with whoever you assign. That needs an account, so it
            is not part of the sample data.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              href="/signup"
              target="_top"
              className="rounded-lg bg-primary transition-colors hover:bg-primary-hover px-4 py-2 text-[13px] font-semibold text-white"
            >
              Get started
            </a>
            <Link href="/demo/jobs" className="text-[13px] font-medium text-muted hover:text-ink">
              Back to jobs
            </Link>
          </div>
        </section>
      </div>
    </Page>
  );
}

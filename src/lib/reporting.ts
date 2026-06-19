import { createClient } from "@/lib/supabase/server";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import {
  type ReportData,
  type SeriesPoint,
  type Granularity,
  type RangeKey,
} from "@/lib/reporting-types";

export type { ReportData, SeriesPoint, FunnelStage, StaffPerf, Granularity, RangeKey } from "@/lib/reporting-types";

/**
 * Reporting figures (WEB-34, WEB-64). Reuses the exact predicates from
 * dashboard-stats (`isPaid`, `amount = invoice_amount ?? amount_held`,
 * unpaid-sent outstanding) so the numbers reconcile with the Dashboard +
 * Finances. Revenue is gross money-in — no commission is surfaced (WEB-60).
 * The revenue series buckets over a chosen range + granularity; WEB-64 also adds
 * average time-to-paid.
 */

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86_400_000;

type Job = {
  id: string;
  payment_status: string | null;
  invoice_status: string | null;
  invoice_amount: number | null;
  amount_held: number | null;
  invoice_paid_at: string | null;
  invoice_sent_at: string | null;
  quote: unknown | null;
  official_quote: unknown | null;
  assigned_to: string | null;
  completed_at: string | null;
};

const amount = (j: Job): number => j.invoice_amount ?? j.amount_held ?? 0;
const isPaid = (j: Job): boolean => j.payment_status === "paid";
const isUnpaidSent = (j: Job): boolean => j.invoice_status === "sent" && j.payment_status !== "paid";

/** Start-of-day for the beginning of the requested range. */
function rangeStart(range: RangeKey, now: Date): Date {
  const d = new Date(now);
  if (range === "30d") {
    d.setDate(d.getDate() - 29);
  } else {
    const back = range === "3m" ? 2 : range === "6m" ? 5 : 11;
    d.setMonth(d.getMonth() - back);
    d.setDate(1);
  }
  d.setHours(0, 0, 0, 0);
  return d;
}

type Bucket = { start: number; end: number; label: string };

function buildBuckets(start: Date, granularity: Granularity, now: Date): Bucket[] {
  const buckets: Bucket[] = [];
  const dayLabel = (d: Date) => `${d.getDate()} ${MONTH_LABELS[d.getMonth()]}`;

  if (granularity === "month") {
    const c = new Date(start.getFullYear(), start.getMonth(), 1);
    while (c <= now) {
      const next = new Date(c.getFullYear(), c.getMonth() + 1, 1);
      buckets.push({ start: c.getTime(), end: next.getTime(), label: MONTH_LABELS[c.getMonth()] });
      c.setMonth(c.getMonth() + 1);
    }
  } else if (granularity === "week") {
    const c = new Date(start);
    c.setDate(c.getDate() - ((c.getDay() + 6) % 7)); // back to Monday
    c.setHours(0, 0, 0, 0);
    while (c.getTime() <= now.getTime()) {
      const next = new Date(c);
      next.setDate(next.getDate() + 7);
      buckets.push({ start: c.getTime(), end: next.getTime(), label: dayLabel(c) });
      c.setDate(c.getDate() + 7);
    }
  } else {
    const c = new Date(start);
    c.setHours(0, 0, 0, 0);
    while (c.getTime() <= now.getTime()) {
      buckets.push({ start: c.getTime(), end: c.getTime() + DAY_MS, label: dayLabel(c) });
      c.setDate(c.getDate() + 1);
    }
  }
  return buckets;
}

export async function getReportData(
  ctx: AuthCtx,
  opts?: { range?: RangeKey; granularity?: Granularity },
): Promise<ReportData> {
  const range: RangeKey = opts?.range ?? "6m";
  const granularity: Granularity = opts?.granularity ?? "month";
  const access = deriveAccess(ctx);
  const supabase = await createClient();

  const [jobsRes, certsRes, staffRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        "id, payment_status, invoice_status, invoice_amount, amount_held, invoice_paid_at, invoice_sent_at, quote, official_quote, assigned_to, completed_at",
      ),
    supabase.from("eicr_certificates").select("id, status"),
    access.isAdmin ? supabase.rpc("list_account_staff") : Promise.resolve({ data: [] as unknown[] }),
  ]);

  const jobs = (jobsRes.data ?? []) as Job[];
  const certs = (certsRes.data ?? []) as { status: string | null }[];

  // ── Revenue series over the chosen range + granularity ──────────────────────
  const now = new Date();
  const buckets = buildBuckets(rangeStart(range, now), granularity, now);
  const series: SeriesPoint[] = buckets.map((b) => ({ label: b.label, revenue: 0 }));
  for (const j of jobs) {
    if (!isPaid(j) || !j.invoice_paid_at) continue;
    const t = new Date(j.invoice_paid_at).getTime();
    const idx = buckets.findIndex((b) => t >= b.start && t < b.end);
    if (idx !== -1) series[idx].revenue += amount(j);
  }

  // ── Avg time-to-paid (days from invoice sent → paid) ────────────────────────
  const paidWithDates = jobs.filter((j) => isPaid(j) && j.invoice_paid_at && j.invoice_sent_at);
  const avgTimeToPaidDays = paidWithDates.length
    ? Math.round(
        paidWithDates.reduce(
          (s, j) => s + (new Date(j.invoice_paid_at!).getTime() - new Date(j.invoice_sent_at!).getTime()),
          0,
        ) /
          paidWithDates.length /
          DAY_MS,
      )
    : null;

  // ── Totals (all-time headline) ──────────────────────────────────────────────
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const totals = {
    moneyIn: jobs.filter(isPaid).reduce((s, j) => s + amount(j), 0),
    thisMonth: jobs
      .filter((j) => isPaid(j) && j.invoice_paid_at && new Date(j.invoice_paid_at).getTime() >= monthStart)
      .reduce((s, j) => s + amount(j), 0),
    outstanding: jobs.filter(isUnpaidSent).reduce((s, j) => s + (j.invoice_amount ?? 0), 0),
    paidCount: jobs.filter(isPaid).length,
  };

  // ── Conversion funnel ────────────────────────────────────────────────────────
  const funnel = [
    { key: "quoted", label: "Quoted", count: jobs.filter((j) => j.quote != null || j.official_quote != null).length },
    { key: "invoiced", label: "Invoiced", count: jobs.filter((j) => j.invoice_status === "sent" || isPaid(j)).length },
    { key: "paid", label: "Paid", count: totals.paidCount },
  ];

  // ── Cert throughput ───────────────────────────────────────────────────────────
  const certCompleted = certs.filter((c) => c.status === "completed").length;
  const certsOut = { total: certs.length, completed: certCompleted, outstanding: certs.length - certCompleted };

  // ── Per-staff performance (admin, multi-member only) ──────────────────────────
  type StaffRow = { id: string; contact_name: string; is_self?: boolean };
  const staffRows = (staffRes.data ?? []) as StaffRow[];
  const staff =
    access.isAdmin && staffRows.length > 1
      ? staffRows
          .map((m) => ({
            id: m.id,
            name: m.contact_name,
            completed: jobs.filter((j) => j.assigned_to === m.id && j.completed_at).length,
            revenue: jobs.filter((j) => j.assigned_to === m.id && isPaid(j)).reduce((s, j) => s + amount(j), 0),
          }))
          .sort((a, b) => b.revenue - a.revenue)
      : [];

  return {
    isAdmin: access.isAdmin,
    totals,
    series,
    range,
    granularity,
    avgTimeToPaidDays,
    funnel,
    certs: certsOut,
    staff,
  };
}

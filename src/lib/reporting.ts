import { createClient } from "@/lib/supabase/server";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { type ReportData, type MonthPoint } from "@/lib/reporting-types";

export type { ReportData, MonthPoint, FunnelStage, StaffPerf } from "@/lib/reporting-types";

/**
 * Reporting figures (WEB-34). Reuses the exact predicates from dashboard-stats
 * (`isPaid`, `amount = invoice_amount ?? amount_held`, unpaid-sent outstanding)
 * so the numbers reconcile with the Dashboard + Finances. Revenue is gross
 * money-in — no commission is surfaced anywhere (WEB-60).
 */

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Job = {
  id: string;
  payment_status: string | null;
  invoice_status: string | null;
  invoice_amount: number | null;
  amount_held: number | null;
  invoice_paid_at: string | null;
  quote: unknown | null;
  official_quote: unknown | null;
  assigned_to: string | null;
  completed_at: string | null;
};

const amount = (j: Job): number => j.invoice_amount ?? j.amount_held ?? 0;
const isPaid = (j: Job): boolean => j.payment_status === "paid";
const isUnpaidSent = (j: Job): boolean => j.invoice_status === "sent" && j.payment_status !== "paid";

export async function getReportData(ctx: AuthCtx): Promise<ReportData> {
  const access = deriveAccess(ctx);
  const supabase = await createClient();

  const [jobsRes, certsRes, staffRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        "id, payment_status, invoice_status, invoice_amount, amount_held, invoice_paid_at, quote, official_quote, assigned_to, completed_at",
      ),
    supabase.from("eicr_certificates").select("id, status"),
    access.isAdmin ? supabase.rpc("list_account_staff") : Promise.resolve({ data: [] as unknown[] }),
  ]);

  const jobs = (jobsRes.data ?? []) as Job[];
  const certs = (certsRes.data ?? []) as { status: string | null }[];

  // ── Revenue over time — last 6 months incl. current ────────────────────────
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { key: d.getFullYear() * 12 + d.getMonth(), label: MONTH_LABELS[d.getMonth()] };
  });
  const idxByKey = new Map(months.map((m, i) => [m.key, i]));
  const monthly: MonthPoint[] = months.map((m) => ({ label: m.label, revenue: 0 }));
  for (const j of jobs) {
    if (!isPaid(j) || !j.invoice_paid_at) continue;
    const d = new Date(j.invoice_paid_at);
    const idx = idxByKey.get(d.getFullYear() * 12 + d.getMonth());
    if (idx !== undefined) monthly[idx].revenue += amount(j);
  }

  // ── Totals ──────────────────────────────────────────────────────────────────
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

  return { isAdmin: access.isAdmin, totals, monthly, funnel, certs: certsOut, staff };
}

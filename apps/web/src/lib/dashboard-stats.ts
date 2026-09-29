import { createClient } from "@/lib/supabase/server";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { resolveCustomerName } from "@/lib/job-customer";

/**
 * Dashboard figures (WEB-33) — a faithful port of the app's HomeScreen "My
 * Summary" so the numbers reconcile exactly. Same predicates, same column
 * fallbacks (`invoice_amount ?? amount_held`), same day/month boundaries.
 *
 * Parity ref: sitepilot-mobile `src/screens/HomeScreen.tsx` (stats + statSeries).
 *
 * WEB-258 Phase 3 — the invoice/payment DATA (amount / status / sent+paid dates)
 * now reads from the real `invoices` + `payments` tables, embedded off the jobs
 * fetch and kept in exact sync with the old jobs columns by the Phase-2 trigger.
 * The derivations below are unchanged (byte-identical) — only their source column
 * moved: `invoice_amount → invoices.amount`, `invoice_status → invoices.status`,
 * `invoice_sent_at → invoices.sent_at`, `invoice_paid_at → invoices.paid_at`,
 * `payment_status → payments.status`. `amount_held`, `quote(_stage)` and
 * `official_quote` stay on jobs unchanged. Scoping (RLS) is unchanged.
 */

// Sun..Sat initials, indexed by Date.getDay().
const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_MS = 86_400_000;
const OVERDUE_DAYS = 14;

// WEB-258: invoice/payment DATA embedded off jobs (one invoices row per job; a
// payments row exists only for paid/refunded/released jobs — so both are read
// defensively as `?.[0]`, matching quotes.ts / invoices.ts).
type InvoiceEmbed = {
  amount: number | null;
  status: string | null;
  sent_at: string | null;
  paid_at: string | null;
};
type PaymentEmbed = { status: string | null };

type Job = {
  id: string;
  customer_name: string | null;
  amount_held: number | null;
  quote_stage: string | null;
  quote: { customer_name?: string | null } | null;
  official_quote: { customer_name?: string | null } | null;
  assigned_to: string | null;
  created_at: string | null;
  completed_at: string | null;
  invoices: InvoiceEmbed[] | null;
  payments: PaymentEmbed[] | null;
};

export type PipelineKey = "new" | "quoted" | "invoiced" | "paid";

export type RecentJob = {
  id: string;
  customer: string;
  status: PipelineKey;
  value: number;
  createdAt: string | null;
};

export type DashboardData = {
  canViewMoney: boolean;
  isAdmin: boolean;
  money: { today: number; awaitingCount: number; thisMonth: number; outstanding: number };
  series: {
    labels: string[];
    today: number[];
    awaiting: number[];
    thisMonth: number[];
    outstanding: number[];
  };
  pipeline: Record<PipelineKey, number>;
  alerts: { overdueInvoices: number; certsOutstanding: number; unassignedJobs: number };
  recent: RecentJob[];
  staff: { id: string; name: string; active: number; isSelf: boolean }[];
};

const ms = (t: string | null): number => (t ? new Date(t).getTime() : 0);

// WEB-258: read the former jobs columns off the embedded invoices/payments rows.
const inv = (j: Job): InvoiceEmbed | undefined => j.invoices?.[0];
const pay = (j: Job): PaymentEmbed | undefined => j.payments?.[0];
const invoiceAmount = (j: Job): number | null => inv(j)?.amount ?? null;
const invoiceStatus = (j: Job): string | null => inv(j)?.status ?? null;
const invoicePaidAt = (j: Job): string | null => inv(j)?.paid_at ?? null;
const invoiceSentAt = (j: Job): string | null => inv(j)?.sent_at ?? null;
const paymentStatus = (j: Job): string | null => pay(j)?.status ?? null;

const amount = (j: Job): number => invoiceAmount(j) ?? j.amount_held ?? 0;
const isPaid = (j: Job): boolean => paymentStatus(j) === "paid";
const isUnpaidSent = (j: Job): boolean =>
  invoiceStatus(j) === "sent" && paymentStatus(j) !== "paid";

function pipelineOf(j: Job): PipelineKey {
  if (isPaid(j)) return "paid";
  if (invoiceStatus(j) === "sent") return "invoiced";
  if (j.quote_stage === "final" || j.official_quote != null) return "quoted";
  return "new";
}

export async function getDashboardData(ctx: AuthCtx): Promise<DashboardData> {
  const access = deriveAccess(ctx);
  const supabase = await createClient();

  const [jobsRes, certsRes, staffRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        "id, customer_name, amount_held, quote_stage, quote, official_quote, assigned_to, created_at, completed_at, invoices(amount, status, sent_at, paid_at), payments(status)",
      )
      .order("created_at", { ascending: false }),
    supabase.from("eicr_certificates").select("id, status"),
    access.isAdmin
      ? supabase.rpc("list_account_staff")
      : Promise.resolve({ data: [] as unknown[] }),
  ]);

  const jobs = (jobsRes.data ?? []) as unknown as Job[];
  const certs = (certsRes.data ?? []) as { status: string | null }[];

  // ── Money tiles (mirror HomeScreen.stats) ─────────────────────────────────
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayMs = todayStart.getTime();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthMs = monthStart.getTime();

  const money = {
    today: jobs
      .filter((j) => isPaid(j) && ms(invoicePaidAt(j)) >= todayMs)
      .reduce((s, j) => s + amount(j), 0),
    awaitingCount: jobs.filter(isUnpaidSent).length,
    thisMonth: jobs
      .filter((j) => isPaid(j) && ms(invoicePaidAt(j)) >= monthMs)
      .reduce((s, j) => s + amount(j), 0),
    outstanding: jobs
      .filter(isUnpaidSent)
      .reduce((s, j) => s + (invoiceAmount(j) ?? 0), 0),
  };

  // ── 7-day sparkline series (mirror HomeScreen.statSeries) ──────────────────
  const days = 7;
  const start = todayMs - (days - 1) * DAY_MS;
  const labels = Array.from(
    { length: days },
    (_, i) => WEEKDAY_INITIALS[new Date(start + i * DAY_MS).getDay()],
  );
  const bucket = (
    pred: (j: Job) => boolean,
    val: (j: Job) => number,
    dateOf: (j: Job) => number,
  ): number[] => {
    const arr = new Array(days).fill(0);
    for (const j of jobs) {
      if (!pred(j)) continue;
      const t = dateOf(j);
      if (!t) continue;
      const idx = Math.floor((t - start) / DAY_MS);
      if (idx >= 0 && idx < days) arr[idx] += val(j);
    }
    return arr;
  };
  const cumulative = (arr: number[]): number[] => {
    let run = 0;
    return arr.map((v) => (run += v));
  };
  const incomeDaily = bucket(isPaid, amount, (j) => ms(invoicePaidAt(j)));
  const series = {
    labels,
    today: incomeDaily,
    awaiting: bucket(isUnpaidSent, () => 1, (j) => ms(j.created_at)),
    thisMonth: cumulative(incomeDaily),
    outstanding: cumulative(bucket(isUnpaidSent, (j) => invoiceAmount(j) ?? 0, (j) => ms(j.created_at))),
  };

  // ── Pipeline snapshot ──────────────────────────────────────────────────────
  const pipeline: Record<PipelineKey, number> = { new: 0, quoted: 0, invoiced: 0, paid: 0 };
  for (const j of jobs) pipeline[pipelineOf(j)] += 1;

  // ── Alerts ─────────────────────────────────────────────────────────────────
  const overdueBefore = Date.now() - OVERDUE_DAYS * DAY_MS;
  const alerts = {
    overdueInvoices: jobs.filter((j) => isUnpaidSent(j) && ms(invoiceSentAt(j)) > 0 && ms(invoiceSentAt(j)) < overdueBefore).length,
    certsOutstanding: certs.filter((c) => c.status !== "completed").length,
    unassignedJobs: jobs.filter((j) => !j.completed_at && !j.assigned_to).length,
  };

  // ── Recent (non-paid, newest first) ────────────────────────────────────────
  const recent: RecentJob[] = jobs
    .filter((j) => !isPaid(j))
    .slice(0, 6)
    .map((j) => ({
      id: j.id,
      customer: resolveCustomerName(j, "Unnamed job"),
      status: pipelineOf(j),
      value: amount(j) || (invoiceAmount(j) ?? 0),
      createdAt: j.created_at,
    }));

  // ── Per-staff active jobs (team accounts, admin only) ───────────────────────
  type StaffRow = { id: string; contact_name: string; is_self?: boolean };
  const staffRows = (staffRes.data ?? []) as StaffRow[];
  const staff =
    access.isAdmin && staffRows.length > 1
      ? staffRows.map((m) => ({
          id: m.id,
          name: m.contact_name,
          isSelf: Boolean(m.is_self),
          active: jobs.filter((j) => !j.completed_at && j.assigned_to === m.id).length,
        }))
      : [];

  return {
    canViewMoney: access.can("view_financials"),
    isAdmin: access.isAdmin,
    money,
    series,
    pipeline,
    alerts,
    recent,
    staff,
  };
}

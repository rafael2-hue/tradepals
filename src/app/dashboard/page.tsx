import Link from "next/link";
import { AlertTriangle, FileWarning, ShieldAlert, ArrowRight } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { getDashboardData, type PipelineKey } from "@/lib/dashboard-stats";
import Sparkline from "@/components/dashboard/Sparkline";

export const dynamic = "force-dynamic";

const GREEN = "#16a34a";
const BLUE = "var(--color-brand-500)";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

function greeting(h: number): string {
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const PIPELINE_META: { key: PipelineKey; label: string }[] = [
  { key: "new", label: "New leads" },
  { key: "quoted", label: "Quoted" },
  { key: "invoiced", label: "Invoiced" },
  { key: "paid", label: "Paid" },
];

const STATUS_CHIP: Record<PipelineKey, { label: string; tone: string }> = {
  new: { label: "New", tone: "bg-amber-50 text-amber-700" },
  quoted: { label: "Quoted", tone: "bg-amber-50 text-amber-700" },
  invoiced: { label: "Invoiced", tone: "bg-brand-50 text-brand-700" },
  paid: { label: "Paid", tone: "bg-green-50 text-green-700" },
};

function MoneyTile({
  label,
  value,
  series,
  color,
  sub,
}: {
  label: string;
  value: string;
  series: number[];
  color: string;
  sub?: string;
}) {
  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1 text-[26px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      <div className="mt-2">
        <Sparkline values={series} color={color} />
      </div>
      {sub ? <p className="mt-1 text-[12px] text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function DashboardHome() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const d = await getDashboardData(ctx);
  const firstName = ctx.contactName?.split(" ")[0];
  const now = new Date();

  const alerts: { icon: typeof AlertTriangle; label: string; href: string }[] = [];
  if (d.canViewMoney && d.alerts.overdueInvoices > 0)
    alerts.push({
      icon: FileWarning,
      label: `${d.alerts.overdueInvoices} overdue invoice${d.alerts.overdueInvoices > 1 ? "s" : ""}`,
      href: "/dashboard/invoices",
    });
  if (d.isAdmin && d.alerts.unassignedJobs > 0)
    alerts.push({
      icon: AlertTriangle,
      label: `${d.alerts.unassignedJobs} unassigned job${d.alerts.unassignedJobs > 1 ? "s" : ""}`,
      href: "/dashboard/jobs?assigned=none",
    });
  if (d.alerts.certsOutstanding > 0)
    alerts.push({
      icon: ShieldAlert,
      label: `${d.alerts.certsOutstanding} cert${d.alerts.certsOutstanding > 1 ? "s" : ""} outstanding`,
      href: "/dashboard/certificates",
    });

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5 lg:h-[100dvh] lg:gap-5 lg:overflow-hidden lg:p-6">
      <header className="shrink-0">
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-ink">
          {greeting(now.getHours())}{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1.5 text-[15px] text-muted">
          <span className="font-medium text-ink">{ctx.businessName}</span> — at a glance, in lockstep
          with the app.
        </p>
      </header>

      <div className="min-h-0 flex-1 lg:overflow-y-auto">
      {/* Money tiles — gated to view_financials */}
      {d.canViewMoney ? (
        <section className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
          <MoneyTile label="Money in today" value={gbp(d.money.today)} series={d.series.today} color={GREEN} />
          <MoneyTile
            label="Awaiting payment"
            value={String(d.money.awaitingCount)}
            series={d.series.awaiting}
            color={BLUE}
            sub={d.money.awaitingCount === 1 ? "invoice" : "invoices"}
          />
          <MoneyTile label="This month" value={gbp(d.money.thisMonth)} series={d.series.thisMonth} color={GREEN} />
          <MoneyTile label="Outstanding" value={gbp(d.money.outstanding)} series={d.series.outstanding} color={BLUE} />
        </section>
      ) : null}

      {/* Alerts */}
      {alerts.length > 0 ? (
        <section className="mt-6 flex flex-wrap gap-2.5">
          {alerts.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.label}
                href={a.href}
                className="flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-2 text-[13px] font-medium text-amber-800 transition-colors hover:bg-amber-100"
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
                {a.label}
              </Link>
            );
          })}
        </section>
      ) : null}

      {/* Pipeline snapshot — each deep-links to Jobs pre-filtered */}
      <section className="mt-8">
        <h2 className="text-[17px] font-semibold text-ink">Pipeline</h2>
        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
          {PIPELINE_META.map(({ key, label }) => (
            <Link
              key={key}
              href={`/dashboard/jobs?status=${key}`}
              className="group rounded-[22px] border border-line bg-paper p-5 shadow-soft transition-colors hover:border-brand-200"
            >
              <p className="text-[13px] text-faint">{label}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[26px] font-medium tracking-[-0.02em] text-ink">
                {d.pipeline[key]}
                <ArrowRight className="h-4 w-4 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Per-staff active jobs — team accounts, admin only */}
      {d.staff.length > 0 ? (
        <section className="mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-semibold text-ink">Team — active jobs</h2>
            <Link href="/dashboard/team" className="text-[13px] text-brand-600 hover:underline">
              Manage
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {d.staff.map((m) => (
              <div
                key={m.id}
                className="flex min-w-[140px] items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-3 shadow-soft"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-[14px] font-medium text-muted">
                  {(m.name?.[0] || "?").toUpperCase()}
                </span>
                <div>
                  <p className="text-[14px] font-medium text-ink">
                    {m.name?.split(" ")[0] || "—"}
                    {m.isSelf ? " (you)" : ""}
                  </p>
                  <p className="text-[12px] text-faint">{m.active} active</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Recent leads / jobs */}
      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[17px] font-semibold text-ink">Recent leads &amp; jobs</h2>
          <Link href="/dashboard/jobs" className="text-[13px] text-brand-600 hover:underline">
            View all
          </Link>
        </div>

        {d.recent.length === 0 ? (
          <div className="mt-4 flex min-h-[160px] flex-col items-center justify-center rounded-[26px] border border-dashed border-line bg-paper/60 px-6 text-center">
            <p className="text-[15px] font-medium text-ink">Nothing open right now</p>
            <p className="mt-1 max-w-sm text-[14px] text-faint">
              New leads and jobs from the app land here.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  {d.canViewMoney ? (
                    <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Value</th>
                  ) : null}
                  <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Date</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((job) => {
                  const chip = STATUS_CHIP[job.status];
                  return (
                    <tr key={job.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-3.5 text-[15px] text-ink">{job.customer}</td>
                      <td className="px-5 py-3.5">
                        <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>
                          {chip.label}
                        </span>
                      </td>
                      {d.canViewMoney ? (
                        <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                          {job.value ? gbp(job.value) : "—"}
                        </td>
                      ) : null}
                      <td className="hidden px-5 py-3.5 text-right text-[14px] text-faint md:table-cell">
                        {job.createdAt
                          ? new Date(job.createdAt).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                            })
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-2">
                          <Link
                            href="/dashboard/jobs"
                            className="rounded-full border border-line px-3 py-1 text-[13px] text-muted hover:bg-canvas hover:text-ink"
                          >
                            Open
                          </Link>
                          {d.canViewMoney && job.status !== "invoiced" ? (
                            <Link
                              href="/dashboard/invoices"
                              className="rounded-full bg-brand-500 px-3 py-1 text-[13px] font-medium text-white hover:bg-brand-600"
                            >
                              Invoice
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}

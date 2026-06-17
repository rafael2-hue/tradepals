import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type JobRow = {
  id: string;
  customer_name: string | null;
  source: string | null;
  payment_status: string | null;
  quote: { total_estimate_low?: number; total_estimate_high?: number } | null;
  created_at: string | null;
  completed_at: string | null;
};

const PAID = new Set(["paid", "captured", "released"]);
const AWAITING = new Set(["invoiced", "held"]);

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

function jobValue(job: JobRow): number {
  return job.quote?.total_estimate_high ?? job.quote?.total_estimate_low ?? 0;
}

function statusChip(status: string | null, completed: boolean) {
  const label = completed
    ? "Complete"
    : status && PAID.has(status)
      ? "Paid"
      : status && AWAITING.has(status)
        ? "Awaiting payment"
        : "Open";
  const tone = completed
    ? "bg-canvas text-faint"
    : status && PAID.has(status)
      ? "bg-green-50 text-green-700"
      : status && AWAITING.has(status)
        ? "bg-brand-50 text-brand-700"
        : "bg-amber-50 text-amber-700";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${tone}`}>{label}</span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[26px] font-medium tracking-[-0.02em] text-ink">{value}</p>
    </div>
  );
}

export default async function DashboardHome() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: electrician } = await supabase
    .from("electricians")
    .select("business_name, contact_name, email")
    .eq("id", user!.id)
    .maybeSingle();

  const { data: jobsData } = await supabase
    .from("jobs")
    .select("id, customer_name, source, payment_status, quote, created_at, completed_at")
    .order("created_at", { ascending: false });

  const jobs = (jobsData ?? []) as JobRow[];

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const openJobs = jobs.filter((j) => !j.completed_at).length;
  const thisMonth = jobs.filter(
    (j) => j.created_at && new Date(j.created_at).getTime() >= monthStart,
  ).length;
  const awaiting = jobs.filter(
    (j) => !j.completed_at && j.payment_status && AWAITING.has(j.payment_status),
  );
  const paidValue = jobs
    .filter((j) => j.payment_status && PAID.has(j.payment_status))
    .reduce((sum, j) => sum + jobValue(j), 0);
  const awaitingValue = awaiting.reduce((sum, j) => sum + jobValue(j), 0);

  const firstName = electrician?.contact_name?.split(" ")[0];
  const recent = jobs.slice(0, 8);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header>
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-ink">
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Signed in as{" "}
          <span className="font-medium text-ink">
            {electrician?.business_name ?? "your business"}
          </span>
          {electrician?.email ? ` · ${electrician.email}` : null} — the same account as your phone.
        </p>
      </header>

      <section className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        <Stat label="Open jobs" value={String(openJobs)} />
        <Stat label="New this month" value={String(thisMonth)} />
        <Stat label="Awaiting payment" value={gbp(awaitingValue)} />
        <Stat label="Paid (lifetime est.)" value={gbp(paidValue)} />
      </section>

      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[17px] font-semibold text-ink">Recent jobs</h2>
          <span className="text-[13px] text-faint">{jobs.length} total</span>
        </div>

        {recent.length === 0 ? (
          <div className="mt-4 flex min-h-[200px] flex-col items-center justify-center rounded-[26px] border border-dashed border-line bg-paper/60 px-6 text-center">
            <p className="text-[15px] font-medium text-ink">No jobs yet</p>
            <p className="mt-1 max-w-sm text-[14px] text-faint">
              When a customer self-quotes you or you create a job in the app, it shows up
              here — in lockstep with your phone.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="hidden px-5 py-3 font-medium sm:table-cell">Source</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">
                    Est. value
                  </th>
                  <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Date</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((job) => (
                  <tr key={job.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3.5 text-[15px] text-ink">
                      {job.customer_name || "—"}
                    </td>
                    <td className="hidden px-5 py-3.5 text-[14px] capitalize text-muted sm:table-cell">
                      {job.source || "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      {statusChip(job.payment_status, Boolean(job.completed_at))}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                      {jobValue(job) ? gbp(jobValue(job)) : "—"}
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-[14px] text-faint md:table-cell">
                      {job.created_at
                        ? new Date(job.created_at).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

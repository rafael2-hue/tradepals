import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deriveAccess } from "@/lib/access";

export const dynamic = "force-dynamic";

type JobRow = {
  id: string;
  customer_name: string | null;
  source: string | null;
  quote: { total_estimate_low?: number; total_estimate_high?: number } | null;
  quote_stage: string | null;
  invoice_amount: number | null;
  invoice_status: string | null;
  invoice_paid_at: string | null;
  payment_status: string | null;
  created_at: string | null;
  completed_at: string | null;
};

type CertRow = {
  id: string;
  certificate_type: string | null;
  status: string | null;
  client_name: string | null;
  installation_address: string | null;
  created_at: string | null;
};

const PAID = new Set(["paid", "captured", "released"]);

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

function estValue(job: JobRow): number {
  return (
    job.invoice_amount ??
    job.quote?.total_estimate_high ??
    job.quote?.total_estimate_low ??
    0
  );
}

function isPaid(job: JobRow): boolean {
  return job.invoice_status === "paid" || (job.payment_status != null && PAID.has(job.payment_status));
}
function isAwaiting(job: JobRow): boolean {
  return !isPaid(job) && (job.invoice_status === "sent" || job.payment_status === "held");
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[26px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      {hint ? <p className="mt-0.5 text-[12px] text-faint">{hint}</p> : null}
    </div>
  );
}

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${tone}`}>{children}</span>
  );
}

export default async function DashboardHome() {
  const { ctx } = await getAuthContext();
  // Layout guarantees ctx, but satisfy types defensively.
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const supabase = await createClient();
  const [jobsRes, certsRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        "id, customer_name, source, quote, quote_stage, invoice_amount, invoice_status, invoice_paid_at, payment_status, created_at, completed_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("eicr_certificates")
      .select("id, certificate_type, status, client_name, installation_address, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const jobs = (jobsRes.data ?? []) as JobRow[];
  const certs = (certsRes.data ?? []) as CertRow[];

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const openJobs = jobs.filter((j) => !j.completed_at).length;
  const pendingQuotes = jobs.filter(
    (j) => !j.completed_at && !isPaid(j) && j.invoice_status !== "sent",
  ).length;
  const awaitingValue = jobs.filter(isAwaiting).reduce((s, j) => s + estValue(j), 0);
  const paidThisMonth = jobs
    .filter(
      (j) =>
        isPaid(j) && j.invoice_paid_at && new Date(j.invoice_paid_at).getTime() >= monthStart,
    )
    .reduce((s, j) => s + estValue(j), 0);

  const showCerts = access.hasFeature("certificates") || certs.length > 0;
  const recentJobs = jobs.slice(0, 6);
  const recentCerts = certs.slice(0, 5);
  const firstName = ctx.contactName?.split(" ")[0];

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header>
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-ink">
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-1.5 text-[15px] text-muted">
          <span className="font-medium text-ink">{ctx.businessName}</span> — your jobs, quotes,
          invoices and certificates, in lockstep with the app.
        </p>
      </header>

      <section className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        <Stat label="Open jobs" value={String(openJobs)} />
        <Stat label="Pending quotes" value={String(pendingQuotes)} />
        <Stat label="Awaiting payment" value={gbp(awaitingValue)} />
        <Stat label="Paid this month" value={gbp(paidThisMonth)} />
      </section>

      <div className={`mt-8 grid gap-6 ${showCerts ? "lg:grid-cols-3" : ""}`}>
        <section className={showCerts ? "lg:col-span-2" : ""}>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-semibold text-ink">Recent jobs</h2>
            <span className="text-[13px] text-faint">{jobs.length} total</span>
          </div>

          {recentJobs.length === 0 ? (
            <div className="mt-4 flex min-h-[180px] flex-col items-center justify-center rounded-[26px] border border-dashed border-line bg-paper/60 px-6 text-center">
              <p className="text-[15px] font-medium text-ink">No jobs yet</p>
              <p className="mt-1 max-w-sm text-[14px] text-faint">
                When a customer self-quotes you or you create a job in the app, it shows up here.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Value</th>
                    <th className="hidden px-5 py-3 text-right font-medium md:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentJobs.map((job) => {
                    const paid = isPaid(job);
                    const awaiting = isAwaiting(job);
                    const complete = Boolean(job.completed_at);
                    return (
                      <tr key={job.id} className="border-b border-line last:border-0">
                        <td className="px-5 py-3.5 text-[15px] text-ink">
                          {job.customer_name || "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          {paid ? (
                            <Chip tone="bg-green-50 text-green-700">Paid</Chip>
                          ) : awaiting ? (
                            <Chip tone="bg-brand-50 text-brand-700">Invoiced</Chip>
                          ) : complete ? (
                            <Chip tone="bg-canvas text-faint">Complete</Chip>
                          ) : job.quote_stage === "final" ? (
                            <Chip tone="bg-amber-50 text-amber-700">Quoted</Chip>
                          ) : (
                            <Chip tone="bg-amber-50 text-amber-700">New</Chip>
                          )}
                        </td>
                        <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                          {estValue(job) ? gbp(estValue(job)) : "—"}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {showCerts ? (
          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="text-[17px] font-semibold text-ink">Certificates</h2>
              <span className="text-[13px] text-faint">{certs.length} total</span>
            </div>
            {recentCerts.length === 0 ? (
              <div className="mt-4 flex min-h-[180px] flex-col items-center justify-center rounded-[26px] border border-dashed border-line bg-paper/60 px-6 text-center">
                <p className="text-[15px] font-medium text-ink">No certificates yet</p>
                <p className="mt-1 text-[14px] text-faint">
                  BS 7671 certs you start in the app appear here.
                </p>
              </div>
            ) : (
              <ul className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
                {recentCerts.map((cert) => (
                  <li
                    key={cert.id}
                    className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 last:border-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] text-ink">
                        {cert.client_name || cert.installation_address || "Certificate"}
                      </span>
                      <span className="block truncate text-[12px] text-faint">
                        {(cert.certificate_type ?? "cert").toUpperCase()}
                      </span>
                    </span>
                    {cert.status === "completed" ? (
                      <Chip tone="bg-green-50 text-green-700">Complete</Chip>
                    ) : (
                      <Chip tone="bg-amber-50 text-amber-700">In progress</Chip>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

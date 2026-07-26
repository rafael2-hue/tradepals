import Link from "next/link";
import { ArrowRight } from "@/lib/icons";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listOutgoingReferrals, listIncomingReferrals, getReferralEarnings, getDefaultReferralRate } from "@/lib/referrals";
import { listJobs } from "@/lib/jobs";
import OutgoingReferrals from "@/components/dashboard/OutgoingReferrals";
import NetworkPassLead, { type ReferableJob } from "@/components/dashboard/NetworkPassLead";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import Page from "@/components/dashboard/Page";

// Jobs in a terminal stage aren't worth passing — a lead is early-stage work.
const TERMINAL = new Set(["completed", "invoiced", "paid", "cancelled"]);

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-paper p-5">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[20px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      {sub ? <p className="mt-0.5 text-[12px] text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function NetworkPage() {
  await requireTabAccess("/dashboard/network");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const canPass = deriveAccess(ctx).can("pass_leads");

  const [outgoing, incoming, earnings, jobs, defaultCut] = await Promise.all([
    listOutgoingReferrals(ctx),
    listIncomingReferrals(ctx),
    getReferralEarnings(ctx),
    canPass ? listJobs(ctx) : Promise.resolve([]),
    getDefaultReferralRate(ctx),
  ]);

  const referable: ReferableJob[] = jobs
    .filter((j) => !TERMINAL.has(j.status))
    .map((j) => ({
      id: j.id,
      label: `${j.jobSummary || "Untitled job"}${j.customer ? ` · ${j.customer}` : ""}`,
    }));

  return (
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "Referrals" }]}
      title="Network"
      actions={canPass ? <NetworkPassLead jobs={referable} defaultCut={defaultCut} /> : undefined}
    >
      <RealtimeRefresh subs={[{ table: "referrals" }]} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Referral earnings" value={gbp(earnings.paid)} sub="paid out to you" />
        <Tile label="Pending" value={gbp(earnings.pending)} sub="awaiting the job being paid" />
        <Tile label="Leads passed" value={String(earnings.passedCount)} />
      </div>
      <p className="mt-3 text-[12px] text-faint">
        You set a referral cut of 1&ndash;30% each time you pass a lead (10% by default). You earn it when the customer pays the job.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Leads passed to me */}
        <section className="overflow-hidden rounded-[18px] border border-line bg-paper">
          <h2 className="px-5 pt-5 text-[13px] font-semibold text-ink">Leads passed to you</h2>
          {incoming.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-faint">No incoming leads yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {incoming.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/dashboard/jobs/${r.jobId}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-canvas"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] text-ink">Lead received</p>
                      <p className="text-[12px] text-faint">
                        <span className="capitalize">{r.status}</span>
                        {r.cut ? ` · ${Math.round(r.cut * 100)}% referral fee` : ""}
                        {r.createdAt ? ` · ${new Date(r.createdAt).toLocaleDateString("en-GB")}` : ""}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Leads I've passed */}
        <section className="overflow-hidden rounded-[18px] border border-line bg-paper">
          <h2 className="px-5 pt-5 text-[13px] font-semibold text-ink">Leads you&apos;ve passed</h2>
          <OutgoingReferrals rows={outgoing} />
        </section>
      </div>
    </Page>
  );
}

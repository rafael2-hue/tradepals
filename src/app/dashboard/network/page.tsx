import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listOutgoingReferrals, listIncomingReferrals, getReferralEarnings } from "@/lib/referrals";
import OutgoingReferrals from "@/components/dashboard/OutgoingReferrals";

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <p className="text-[13px] text-faint">{label}</p>
      <p className="mt-1.5 text-[26px] font-medium tracking-[-0.02em] text-ink">{value}</p>
      {sub ? <p className="mt-0.5 text-[12px] text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function NetworkPage() {
  await requireTabAccess("/dashboard/network");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [outgoing, incoming, earnings] = await Promise.all([
    listOutgoingReferrals(ctx),
    listIncomingReferrals(ctx),
    getReferralEarnings(ctx),
  ]);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Network</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Pass leads to other tradespeople for a cut, receive their leads, and track what converts. Pass a lead from any job&apos;s detail page.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Referral earnings" value={gbp(earnings.paid)} sub="paid out to you" />
        <Tile label="Pending" value={gbp(earnings.pending)} sub="awaiting the job being paid" />
        <Tile label="Leads passed" value={String(earnings.passedCount)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Leads passed to me */}
        <section className="overflow-hidden rounded-[22px] border border-line bg-paper shadow-soft">
          <h2 className="px-5 pt-5 text-[15px] font-semibold text-ink">Leads passed to you</h2>
          {incoming.length === 0 ? (
            <p className="px-5 py-8 text-center text-[14px] text-faint">No incoming leads yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {incoming.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/dashboard/jobs/${r.jobId}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-canvas"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] text-ink">Lead received</p>
                      <p className="text-[12px] text-faint">
                        <span className="capitalize">{r.status}</span>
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
        <section className="overflow-hidden rounded-[22px] border border-line bg-paper shadow-soft">
          <h2 className="px-5 pt-5 text-[15px] font-semibold text-ink">Leads you&apos;ve passed</h2>
          <OutgoingReferrals rows={outgoing} />
        </section>
      </div>
    </div>
  );
}

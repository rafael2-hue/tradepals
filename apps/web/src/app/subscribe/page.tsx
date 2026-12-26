import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import { getAuthContext } from "@/lib/auth";
import { isAdminRole } from "@/lib/access";
import { safeNext, withNext } from "@/lib/next-path";
import { createClient } from "@/lib/supabase/server";
import { billingDate, priceLabel, readSubscription } from "@/lib/subscription";
import { signOut } from "@/app/dashboard/actions";
import { getPlan } from "./actions";
import { ConfirmCheckout, PortalButton, SubscribeButton } from "./SubscribeButtons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Subscribe | TradePals", robots: { index: false } };

/**
 * The paywall. proxy.ts sends a locked account here from anywhere in the dashboard, and
 * Stripe Checkout returns here (?session_id=…) before going on to `next`.
 */
export default async function SubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const { user, ctx } = await getAuthContext();
  if (!user) redirect(withNext("/login", next));
  if (!ctx) redirect(withNext("/onboarding", next));

  if (params.session_id) {
    return (
      <AuthShell>
        <ConfirmCheckout sessionId={params.session_id} next={next ?? "/dashboard"} />
      </AuthShell>
    );
  }

  const sub = await readSubscription(await createClient());
  if (sub.hasAccess) redirect(next ?? "/dashboard");

  return (
    <AuthShell>
      <Paywall
        isAdmin={isAdminRole(ctx.role)}
        // A card that kept failing needs a new card, not a second subscription.
        failed={sub.hasBilling && (sub.status === "past_due" || sub.status === "unpaid")}
        returning={sub.status !== null}
        next={next}
      />
      <div className="mt-6 flex gap-5 text-[13px] text-faint">
        <a href="/dashboard/settings" className="hover:text-ink">
          Settings
        </a>
        <form action={signOut}>
          <button type="submit" className="hover:text-ink">
            Sign out
          </button>
        </form>
      </div>
    </AuthShell>
  );
}

const TITLE = "text-[26px] font-semibold tracking-[-0.02em] text-ink";
const TEXT = "mt-1.5 text-[14px] text-muted";

async function Paywall({
  isAdmin,
  failed,
  returning,
  next,
}: {
  isAdmin: boolean;
  failed: boolean;
  returning: boolean;
  next: string | null;
}) {
  if (!isAdmin) {
    return (
      <>
        <h1 className={TITLE}>Your firm&apos;s subscription isn&apos;t active</h1>
        <p className={TEXT}>Ask the account owner to start it. Your work is saved.</p>
      </>
    );
  }
  if (failed) {
    return (
      <>
        <h1 className={TITLE}>Your payment didn&apos;t go through</h1>
        <p className={TEXT}>Update your card to get back in. Your work is saved.</p>
        <PortalButton className="mt-7">Update card</PortalButton>
      </>
    );
  }

  const { data: plan, error } = await getPlan();
  if (!plan) {
    return (
      <>
        <h1 className={TITLE}>We can&apos;t take payments just now</h1>
        <p className={TEXT}>{error}</p>
      </>
    );
  }
  const price = `${priceLabel(plan.amountPence)} a month${plan.plusVat ? " + VAT" : ""}`;
  // The first payment lands when the trial ends, so say the date before the card is asked for.
  const firstPayment = billingDate(new Date(Date.now() + plan.trialDays * 86_400_000).toISOString());
  return (
    <>
      <h1 className={TITLE}>
        {plan.trialDays > 0 ? `Try TradePals free for ${plan.trialDays} days` : returning ? "Start your subscription again" : "Start your subscription"}
      </h1>
      <p className={TEXT}>Every certificate, plus your jobs, quotes and invoices, for your whole firm.</p>
      <p className="mt-7 text-[20px] font-semibold tracking-[-0.01em] text-ink">{price}</p>
      <p className="mt-1 text-[13px] text-muted">
        {plan.trialDays > 0
          ? plan.needsCard
            ? `Nothing to pay today. Your card is charged from ${firstPayment}, unless you cancel first.`
            : "Nothing to pay today, and no card needed."
          : "Cancel any time. You keep access to the end of the month you've paid for."}
      </p>
      <SubscribeButton next={next} className="mt-5">
        {plan.trialDays > 0 ? "Start free trial" : "Subscribe"}
      </SubscribeButton>
    </>
  );
}

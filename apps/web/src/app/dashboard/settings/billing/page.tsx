import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import { buttonClass } from "@/components/dashboard/Button";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";
import { ManageBilling } from "@/components/dashboard/SubscriptionBanner";
import { FEE_LABEL } from "@/lib/fees";
import { billingDate, readSubscription, type Subscription } from "@/lib/subscription";

export const dynamic = "force-dynamic";

/** The subscription in one line, e.g. "Free trial until 9 January 2027". */
function subscriptionLine(s: Subscription): string {
  if (s.free) return "Free access";
  if (s.status === "past_due") return s.hasAccess && s.graceEndsAt ? `Payment failed. Update your card by ${billingDate(s.graceEndsAt)}` : "Payment failed";
  if (s.status === "trialing" || s.status === "active") {
    if (s.cancelsAtPeriodEnd && s.periodEndsAt) return `Cancelled. Access until ${billingDate(s.periodEndsAt)}`;
    if (s.status === "trialing" && s.trialEndsAt) return `Free trial until ${billingDate(s.trialEndsAt)}`;
    return s.periodEndsAt ? `Active. Renews ${billingDate(s.periodEndsAt)}` : "Active";
  }
  return "Not active";
}

/**
 * Settings → Payments: the TradePals subscription (once the paywall is on, lib/subscription.ts),
 * the card fee, and getting paid by customers — Stripe Connect, bank and payouts (WEB-326
 * surface). Route kept at /settings/billing so old links still work. A locked account can
 * still open it (openWhenLocked).
 */
export default async function BillingPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("electricians")
    .select("stripe_charges_enabled, stripe_payouts_enabled, bank_last4, verification_status")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (!row) return null;
  const sub = await readSubscription(supabase);

  const canBank = access.can("bank_details");
  const takesCardPayments = access.canArea("invoices");
  const yes = (v: string) => <span className="text-[13px] font-medium text-green-700">{v}</span>;
  const no = (v: string) => <span className="text-[13px] text-faint">{v}</span>;

  return (
    <SettingsShell title="Payments">
      {sub.paywallOn ? (
        <SettingsSection title="TradePals subscription">
          <SettingRow label={subscriptionLine(sub)}>
            {!access.isAdmin ? null : sub.hasBilling && sub.status !== "canceled" ? (
              <ManageBilling label="Manage subscription" />
            ) : sub.free ? null : (
              <a href="/subscribe" className={buttonClass("primary")}>
                Subscribe
              </a>
            )}
          </SettingRow>
        </SettingsSection>
      ) : null}

      <SettingsSection title={sub.paywallOn ? "Card fee" : "What TradePals costs"}>
        {sub.paywallOn ? null : <p className="text-[20px] font-semibold tracking-[-0.01em] text-ink">Free to use</p>}
        <p className="mt-0.5 text-[13px] text-muted">
          {`Invoices your customers pay by card through the app carry a ${FEE_LABEL} fee, to cover what Stripe charges. Cash and bank transfer carry none.`}
        </p>
      </SettingsSection>

      {/* Getting paid by your customers (Stripe Connect) */}
      {takesCardPayments ? (
        <>
          <SettingsSection title="Getting paid by customers">
            <SettingRow label="Card payments" description="Take card payments on invoices">
              {row.stripe_charges_enabled ? yes("Ready") : no("Not set up")}
            </SettingRow>
            <SettingRow label="Payouts">{row.stripe_payouts_enabled ? yes("Enabled") : no("Not set up")}</SettingRow>
            {canBank ? (
              <SettingRow label="Bank account">
                {row.bank_last4 ? <span className="text-[13px] text-ink">•••• {row.bank_last4}</span> : no("Not added")}
              </SettingRow>
            ) : null}
            <SettingRow label="Verification">
              {row.verification_status === "verified" ? yes("Verified") : <span className="text-[13px] text-amber-700">Unverified</span>}
            </SettingRow>
          </SettingsSection>

          <ConnectOnboarding
            canSetup={canBank}
            alreadyEnabled={!!row.stripe_charges_enabled && !!row.stripe_payouts_enabled}
          />
        </>
      ) : null}
    </SettingsShell>
  );
}

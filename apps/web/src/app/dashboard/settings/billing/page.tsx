import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";
import { PLATFORM_FEE_PCT } from "@/lib/fees";

export const dynamic = "force-dynamic";

/**
 * Settings → Payments. Pay as you go since 3 October 2026 (lib/packages.ts): the
 * software is free, so this page states the card fee and handles getting paid by
 * customers — Stripe Connect, bank and payouts (WEB-326 surface). Route kept at
 * /settings/billing so old links still work.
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

  const canBank = access.can("bank_details");
  const takesCardPayments = access.canArea("invoices");
  const yes = (v: string) => <span className="text-[13px] font-medium text-green-700">{v}</span>;
  const no = (v: string) => <span className="text-[13px] text-faint">{v}</span>;

  return (
    <SettingsShell title="Payments">
      <SettingsSection title="What TradePals costs">
        <p className="text-[20px] font-semibold tracking-[-0.01em] text-ink">Free to use</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {`Invoices your customers pay by card through the app carry a ${PLATFORM_FEE_PCT.toFixed(1)}% fee. Cash and bank transfer carry none.`}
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

import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";

export const dynamic = "force-dynamic";

// WEB-326 (PAYG pivot): no plans/subscriptions any more — this page is purely
// the payment setup surface (Stripe Connect + bank + payouts). Route kept at
// /settings/billing so existing "connect your bank" links keep working.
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
  const yes = (v: string) => <span className="text-[13px] font-medium text-green-700">{v}</span>;
  const no = (v: string) => <span className="text-[13px] text-faint">{v}</span>;

  return (
    <SettingsShell title="Payments" description="Card payments, payouts and your bank account.">
      <SettingsSection title="Payments & payouts">
        <SettingRow label="Card payments" description="Take card payments on invoices">
          {row.stripe_charges_enabled ? yes("Ready") : no("Not set up")}
        </SettingRow>
        <SettingRow label="Payouts">{row.stripe_payouts_enabled ? yes("Enabled") : no("Not set up")}</SettingRow>
        {canBank ? (
          <SettingRow label="Bank account">
            {row.bank_last4 ? <span className="text-[13px] text-ink">•••• {row.bank_last4}</span> : no("Not added")}
          </SettingRow>
        ) : null}
        <SettingRow label="Verification" divided={false}>
          {row.verification_status === "verified" ? yes("Verified") : <span className="text-[13px] text-amber-700">Unverified</span>}
        </SettingRow>
      </SettingsSection>

      <ConnectOnboarding
        canSetup={canBank}
        alreadyEnabled={!!row.stripe_charges_enabled && !!row.stripe_payouts_enabled}
      />
    </SettingsShell>
  );
}

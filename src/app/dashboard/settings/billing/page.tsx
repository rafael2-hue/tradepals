import { getAuthContext } from "@/lib/auth";
import { deriveAccess, TIER_LABEL, type SubscriptionTier } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("electricians")
    .select("subscription_tier, quotes_used_this_period, stripe_charges_enabled, stripe_payouts_enabled, bank_last4, verification_status")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (!row) return null;

  const tier = (row.subscription_tier as SubscriptionTier) ?? "free";
  const canBank = access.can("bank_details");
  const yes = (v: string) => <span className="text-[13px] font-medium text-green-700">{v}</span>;
  const no = (v: string) => <span className="text-[13px] text-faint">{v}</span>;

  return (
    <SettingsShell title="Billing & plan" description="Your subscription and payment setup.">
      <SettingsSection title="Plan">
        <SettingRow
          label={TIER_LABEL[tier]}
          description={`${row.quotes_used_this_period ?? 0} quotes used this period`}
          divided={false}
        >
          <span className="text-[12px] text-faint">Upgrades billed in the app for now</span>
        </SettingRow>
      </SettingsSection>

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

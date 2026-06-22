import Link from "next/link";
import { LogOut } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { settingsNav } from "@/lib/nav";
import { deriveAccess, TIER_LABEL, type SubscriptionTier } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import SettingsForm from "@/components/dashboard/SettingsForm";
import LogoUpload from "@/components/dashboard/LogoUpload";
import AccountActions from "@/components/dashboard/AccountActions";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";
import { signOut } from "@/app/dashboard/actions";
import Page from "@/components/dashboard/Page";
import ThemeToggle from "@/components/dashboard/ThemeToggle";

export const dynamic = "force-dynamic";

function StatusRow({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-line py-2.5 last:border-0">
      <span className="text-[13px] text-muted">{label}</span>
      <span
        className={`text-[13px] font-medium ${
          ok === true ? "text-green-700" : ok === false ? "text-amber-700" : "text-ink"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default async function SettingsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("electricians")
    .select(
      "business_name, contact_name, phone, email, service_area, slug, logo_url, invoice_logo_url, invoice_brand_color, invoice_secondary_color, invoice_button_text, subscription_tier, quotes_used_this_period, stripe_charges_enabled, stripe_payouts_enabled, bank_last4, verification_status",
    )
    .eq("id", ctx.userId)
    .maybeSingle();
  if (!row) return null;

  const tier = (row.subscription_tier as SubscriptionTier) ?? "free";
  const canBank = access.can("bank_details");

  return (
    <Page breadcrumb={[{ label: "Settings" }]} title="Settings">
      <section className="mb-5 rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Admin &amp; tools</h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {settingsNav(ctx).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-xl border border-line bg-canvas px-3.5 py-3 text-[13px] text-ink hover:border-brand-200 hover:bg-paper"
            >
              <Icon className="h-[18px] w-[18px] text-faint" strokeWidth={2} /> {label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm
            initial={{
              business_name: row.business_name ?? "",
              contact_name: row.contact_name ?? "",
              phone: row.phone ?? "",
              email: row.email ?? "",
              service_area: row.service_area ?? "",
              invoice_brand_color: row.invoice_brand_color ?? "",
              invoice_secondary_color: row.invoice_secondary_color ?? "",
              invoice_button_text: row.invoice_button_text ?? "",
              slug: row.slug ?? "",
            }}
            canBranding={access.can("invoice_branding")}
          />
          <div className="mt-5">
            <LogoUpload
              companyUrl={(row.logo_url as string) ?? null}
              invoiceUrl={(row.invoice_logo_url as string) ?? null}
            />
          </div>
        </div>

        {/* Right column — read-only status */}
        <div className="space-y-5">
          <div className="rounded-[18px] border border-line bg-paper p-5">
            <h2 className="text-[13px] font-semibold text-ink">Appearance</h2>
            <p className="mt-0.5 text-[13px] text-faint">Theme for this browser.</p>
            <div className="mt-3">
              <ThemeToggle />
            </div>
          </div>

          <div className="rounded-[18px] border border-line bg-paper p-5">
            <h2 className="text-[13px] font-semibold text-ink">Plan</h2>
            <p className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-ink">{TIER_LABEL[tier]}</p>
            <p className="mt-0.5 text-[13px] text-faint">{row.quotes_used_this_period ?? 0} quotes used this period</p>
            <p className="mt-3 text-[12px] text-faint">
              Upgrades + team seats are billed in the app for now — web billing is coming.
            </p>
          </div>

          <div className="rounded-[18px] border border-line bg-paper p-5">
            <h2 className="text-[13px] font-semibold text-ink">Payments &amp; payouts</h2>
            <div className="mt-2">
              <StatusRow label="Card payments" value={row.stripe_charges_enabled ? "Ready" : "Not set up"} ok={!!row.stripe_charges_enabled} />
              <StatusRow label="Payouts" value={row.stripe_payouts_enabled ? "Enabled" : "Not set up"} ok={!!row.stripe_payouts_enabled} />
              {canBank ? (
                <StatusRow label="Bank account" value={row.bank_last4 ? `•••• ${row.bank_last4}` : "Not added"} />
              ) : null}
              <StatusRow label="Verification" value={row.verification_status === "verified" ? "Verified" : "Unverified"} ok={row.verification_status === "verified"} />
            </div>
          </div>

          <ConnectOnboarding
            canSetup={canBank}
            alreadyEnabled={!!row.stripe_charges_enabled && !!row.stripe_payouts_enabled}
          />

          <div className="rounded-[18px] border border-line bg-paper p-5">
            <h2 className="text-[13px] font-semibold text-ink">Account</h2>
            <div className="mt-3 flex flex-col gap-2 text-[13px]">
              <Link href="/privacy" className="text-muted hover:text-ink">Privacy policy</Link>
              <Link href="/terms" className="text-muted hover:text-ink">Terms of use</Link>
            </div>
            <form action={signOut} className="mt-4 border-t border-line pt-4">
              <button type="submit" className="flex items-center gap-2 text-[13px] font-medium text-muted hover:text-ink">
                <LogOut className="h-[18px] w-[18px]" strokeWidth={2} /> Sign out
              </button>
            </form>
          </div>

          <AccountActions email={ctx.email} />
        </div>
      </div>
    </Page>
  );
}

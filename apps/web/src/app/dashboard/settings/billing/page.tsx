import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import ConnectOnboarding from "@/components/dashboard/ConnectOnboarding";
import { buttonClass } from "@/components/dashboard/Button";
import { Check } from "@/lib/icons";
import { certificateUsage } from "@/lib/billing";
import { PLATFORM_FEE_PCT } from "@/lib/fees";
import {
  DOOR,
  PACKAGES,
  PACKAGE_ORDER,
  TRIAL_CERTIFICATES,
  billingPortalUrl,
  packageForTier,
  packagesEnforced,
  paymentLinkFor,
  type PackageId,
} from "@/lib/packages";

export const dynamic = "force-dynamic";

/**
 * Settings → Plan & payments. Two jobs on one page:
 *   1. Your TradePals package (lib/packages.ts): what you're on, the certificates
 *      used this month, and choosing / changing it. Choosing goes to the package's
 *      Stripe Payment Link with this account's id attached, so the billing webhook
 *      can switch the package on by itself (apps/web/docs/billing-setup.md).
 *      Changing an existing package goes through Stripe's customer portal — a second
 *      Payment Link would start a second subscription.
 *   2. Getting paid by your customers — Stripe Connect, bank and payouts (WEB-326
 *      surface, unchanged). Only where the package has invoices, so Certify's page is
 *      just the package. Route kept at /settings/billing so old links still work.
 */
export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);
  const { paid } = await searchParams;

  const supabase = await createClient();
  const [{ data: row }, usage] = await Promise.all([
    supabase
      .from("electricians")
      .select("stripe_charges_enabled, stripe_payouts_enabled, bank_last4, verification_status")
      .eq("id", ctx.userId)
      .maybeSingle(),
    certificateUsage(ctx),
  ]);
  if (!row) return null;

  // A door sign-up on its free founding period has no Stripe subscription yet: it
  // chooses a package through the founding-price links, not the portal.
  const founding = !!ctx.founding;
  const pkg = founding ? null : packageForTier(ctx.tier);
  const enforced = packagesEnforced();
  const portal = billingPortalUrl();
  const canChange = access.isAdmin;
  const canBank = access.can("bank_details");
  const takesCardPayments = access.canArea("invoices");
  const yes = (v: string) => <span className="text-[13px] font-medium text-green-700">{v}</span>;
  const no = (v: string) => <span className="text-[13px] text-faint">{v}</span>;

  return (
    <SettingsShell title="Plan & payments">
      {paid ? (
        <SettingsSection>
          <p className="text-[13px] font-medium text-ink">Payment received. Thank you.</p>
          <p className="mt-0.5 text-[13px] text-muted">
            Your package switches on within a minute. Refresh this page if it hasn&apos;t shown yet.
          </p>
        </SettingsSection>
      ) : null}

      {founding ? (
        <SettingsSection title="Founding member">
          <p className="text-[13px] text-ink">
            {ctx.foundingUntil && new Date(ctx.foundingUntil) > new Date()
              ? `Free until ${new Date(ctx.foundingUntil).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
              : "Your free months have ended."}
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            Then £{DOOR.foundingPriceGbp.certify} a month for Certify or £{DOOR.foundingPriceGbp.business} for Business, for life.
          </p>
        </SettingsSection>
      ) : null}

      {/* 1 · Your package */}
      {founding ? null : <SettingsSection title="Your package">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[20px] font-semibold tracking-[-0.01em] text-ink">{pkg ? pkg.name : "No package yet"}</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {pkg
                ? `£${pkg.priceGbp} a month + VAT. ${pkg.summary}`
                : enforced
                  ? `You can try Capture on ${TRIAL_CERTIFICATES} certificates. Choose a package below to keep going.`
                  : "Everything is open while packages are being switched on."}
            </p>
          </div>
          {pkg && portal && canChange ? (
            <a href={portal} target="_blank" rel="noreferrer noopener" className={buttonClass("utility")}>
              Manage billing
            </a>
          ) : null}
        </div>
        <UsageMeter used={usage.used} limit={pkg ? usage.limit : enforced ? usage.limit : null} window={usage.window} />
      </SettingsSection>}

      {/* 2 · Choose or change */}
      <SettingsSection
        title={pkg ? "Change package" : "Choose a package"}
        description={`Prices are per month, before VAT. Invoices your customers pay by card through the app carry a ${PLATFORM_FEE_PCT.toFixed(1)}% fee.`}
      >
        <div className="grid gap-3 md:grid-cols-2">
          {PACKAGE_ORDER.map((id) => (
            <PlanCard
              key={id}
              id={id}
              current={pkg?.id === id}
              hasPackage={Boolean(pkg)}
              canChange={canChange}
              link={paymentLinkFor(id, { userId: ctx.userId, email: ctx.email }, { founding })}
              portal={portal}
              priceGbp={founding ? DOOR.foundingPriceGbp[id] : undefined}
            />
          ))}
        </div>
      </SettingsSection>

      {/* 3 · Getting paid by your customers (Stripe Connect) */}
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

function UsageMeter({ used, limit, window }: { used: number; limit: number | null; window: "month" | "trial" }) {
  const label = window === "trial" ? "Trial certificates" : "Certificates this month";
  if (limit == null) {
    return (
      <p className="mt-5 text-[13px] text-muted">
        <span className="font-medium text-ink">{used}</span> {window === "trial" ? "certificates so far" : "certificates this month"}
        {" · "}unlimited
      </p>
    );
  }
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const full = used >= limit;
  return (
    <div className="mt-5 max-w-md">
      <div className="flex items-center justify-between text-[12.5px]">
        <span className="font-medium text-ink">{label}</span>
        <span className={`tabular-nums ${full ? "font-medium text-red-600" : "text-muted"}`}>
          {used} of {limit}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-sm bg-line">
        <div className={`h-full rounded-sm ${full ? "bg-red-600" : pct >= 80 ? "bg-amber-500" : "bg-ink"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function PlanCard({
  id,
  current,
  hasPackage,
  canChange,
  link,
  portal,
  priceGbp,
}: {
  id: PackageId;
  current: boolean;
  hasPackage: boolean;
  canChange: boolean;
  link: string | null;
  portal: string | null;
  priceGbp?: number;
}) {
  const p = PACKAGES[id];
  let action: React.ReactNode;
  if (current) {
    action = <span className={buttonClass("utility", "cursor-default opacity-70")}>Your package</span>;
  } else if (!canChange) {
    action = <span className="text-[12.5px] text-faint">Ask the account owner to change the package.</span>;
  } else if (hasPackage) {
    // Switching an existing subscription happens in Stripe's portal, never a second link.
    action = portal ? (
      <a href={portal} target="_blank" rel="noreferrer noopener" className={buttonClass("primary")}>
        Switch to {p.name}
      </a>
    ) : (
      <a href="mailto:support@tradepals.co" className={buttonClass("utility")}>
        Email us to switch
      </a>
    );
  } else if (link) {
    action = (
      <a href={link} className={buttonClass(id === "business" ? "primary" : "utility")}>
        Choose {p.name}
      </a>
    );
  } else {
    action = <span className="text-[12.5px] text-faint">Online payment isn&apos;t switched on yet.</span>;
  }

  return (
    <div className={`flex flex-col rounded-xl border p-5 ${current ? "border-ink" : "border-line"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-semibold text-ink">{p.name}</p>
        <p className="text-[13px] text-muted">
          <span className="text-[20px] font-semibold text-ink">£{priceGbp ?? p.priceGbp}</span> a month + VAT
        </p>
      </div>
      <p className="mt-1 text-[13px] text-muted">{p.summary}</p>
      <ul className="mb-5 mt-4 space-y-2">
        {p.includes.map((t) => (
          <li key={t} className="flex items-start gap-2 text-[13px] text-ink">
            <Check className="mt-[3px] h-3.5 w-3.5 flex-none text-muted" />
            {t}
          </li>
        ))}
      </ul>
      <div className="mt-auto">{action}</div>
    </div>
  );
}

import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { visibleNav } from "@/lib/nav";

export const dynamic = "force-dynamic";

/** Canonical post-login landing (WEB-465): Inbox. Home was removed, so `/dashboard`
 *  is the single redirect point every post-login destination (login / signup /
 *  onboarding / auth callback all target `/dashboard`) resolves through — change the
 *  landing here and everywhere follows. SPARK now opens from the sidebar launcher.
 *
 *  Packages (lib/packages.ts): a Certify account has no Inbox, so it lands on
 *  Capture. The target is always a tab the account can see — requireTabAccess sends
 *  a hidden tab back here, and landing on one would loop. */
export default async function DashboardIndex() {
  const { user, ctx } = await getAuthContext();
  if (!user) redirect("/login");
  if (!ctx) redirect("/onboarding"); // same as the dashboard layout
  // A door sign-up starts in Capture until it has finished signing up.
  if (ctx.needsDetails) redirect("/dashboard/capture");
  const tabs = visibleNav(ctx).filter((t) => !t.hidden && !t.comingSoon);
  const target =
    tabs.find((t) => t.href === "/dashboard/inbox")?.href ??
    tabs.find((t) => t.href === "/dashboard/capture")?.href ??
    tabs[0]?.href ??
    "/dashboard/settings/billing";
  redirect(target);
}

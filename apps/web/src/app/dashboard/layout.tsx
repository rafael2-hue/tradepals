import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import AppShell from "@/components/dashboard/AppShell";
import AppToaster from "@/components/dashboard/AppToaster";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import SubscriptionBanner from "@/components/dashboard/SubscriptionBanner";
import { isAdminRole } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { billingDate, readSubscription } from "@/lib/subscription";
import { PostHogIdentify } from "@/components/PostHogIdentify";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, ctx, needsProfile } = await getAuthContext();

  // Proxy already gates /dashboard, but never render the shell without a
  // signed-in, profiled account.
  if (!user) redirect("/login");
  if (needsProfile || !ctx) redirect("/onboarding");

  // Locking is proxy.ts's job; here only the warning while a failed payment can be fixed.
  const sub = await readSubscription(await createClient());
  const warn = sub.paywallOn && sub.hasAccess && !sub.free && sub.graceEndsAt;

  return (
    <AuthProvider ctx={ctx}>
      {/* WEB-407 — identify by the Supabase auth user id (same key mobile uses) so web +
          mobile unify into one person in PostHog. */}
      <PostHogIdentify userId={user.id} email={user.email} />
      {/* Live role/permission updates (WEB-272): when an admin changes this user's
          electricians row, refresh so getAuthContext re-derives access — no re-login. */}
      <RealtimeRefresh subs={[{ table: "electricians", filter: `id=eq.${ctx.userId}` }]} />
      <AppShell
        banner={warn ? <SubscriptionBanner lockDate={billingDate(warn)} canManage={isAdminRole(ctx.role)} /> : null}
      >
        {children}
      </AppShell>
      {/* WEB-390 — one global toast surface for the whole dashboard (rule #18). */}
      <AppToaster />
    </AuthProvider>
  );
}

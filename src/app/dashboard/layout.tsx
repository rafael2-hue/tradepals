import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import DashboardNav from "@/components/dashboard/DashboardNav";
import ProfileMenu from "@/components/dashboard/ProfileMenu";
import GlobalSearch from "@/components/dashboard/GlobalSearch";
import AssistantFab from "@/components/dashboard/AssistantFab";
import HelpMenu from "@/components/dashboard/HelpMenu";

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

  return (
    <AuthProvider ctx={ctx}>
      <div className="flex h-screen overflow-hidden bg-canvas">
        {/* Desktop sidebar — the control center is a wide-screen, desk-first hub. */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col lg:flex">
          <div className="flex items-center gap-1 px-3 pt-4">
            <div className="min-w-0 flex-1">
              <ProfileMenu />
            </div>
            <GlobalSearch />
          </div>
          <div className="mt-1 flex-1 overflow-y-auto pb-2">
            <DashboardNav />
          </div>
          <div className="shrink-0 border-t border-line px-3 py-2">
            <HelpMenu />
          </div>
        </aside>

        {/* One persistent white canvas on the gray, constant on every page (WEB-100) */}
        <div className="min-w-0 flex-1 overflow-hidden p-2 sm:p-3">
          <main className="h-full overflow-hidden rounded-2xl border border-line bg-paper shadow-soft">
            {children}
          </main>
        </div>
      </div>

      <AssistantFab />
    </AuthProvider>
  );
}

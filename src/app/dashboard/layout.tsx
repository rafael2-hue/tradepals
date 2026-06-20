import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import DashboardNav from "@/components/dashboard/DashboardNav";
import ProfileMenu from "@/components/dashboard/ProfileMenu";
import TopBar from "@/components/dashboard/TopBar";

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
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-paper lg:flex">
          <div className="px-3 pt-4">
            <ProfileMenu />
          </div>
          <div className="mt-1 flex-1 overflow-y-auto pb-4">
            <DashboardNav />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:pl-5">
          <TopBar />
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}

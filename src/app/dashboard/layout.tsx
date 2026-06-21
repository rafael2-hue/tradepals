import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import Sidebar from "@/components/dashboard/Sidebar";
import AssistantFab from "@/components/dashboard/AssistantFab";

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
        {/* Desktop sidebar — resizable + collapsible (WEB-103). */}
        <Sidebar />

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

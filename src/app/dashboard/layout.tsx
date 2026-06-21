import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import DashboardShell from "@/components/dashboard/DashboardShell";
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
      <DashboardShell>{children}</DashboardShell>

      <AssistantFab />
    </AuthProvider>
  );
}

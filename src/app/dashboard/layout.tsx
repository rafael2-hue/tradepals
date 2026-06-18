import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import DashboardNav from "@/components/dashboard/DashboardNav";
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

  const initial = (ctx.businessName[0] || "T").toUpperCase();

  return (
    <AuthProvider ctx={ctx}>
      <div className="flex min-h-screen bg-canvas">
        {/* Desktop sidebar — the control center is a wide-screen, desk-first hub. */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-paper lg:flex">
          <div className="flex items-center gap-3 px-5 py-5">
            {ctx.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ctx.logoUrl}
                alt={ctx.businessName}
                className="h-9 w-9 rounded-full bg-canvas object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-[15px] font-medium text-white">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">{ctx.businessName}</p>
              <p className="text-[12px] text-faint">Control center</p>
            </div>
          </div>
          <div className="mt-1 flex-1 overflow-y-auto pb-4">
            <DashboardNav />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}

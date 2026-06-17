import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import DashboardNav from "@/components/dashboard/DashboardNav";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Belt-and-braces: the proxy already gates /dashboard, but never render the
  // shell without a session.
  if (!user) redirect("/login");

  const { data: electrician } = await supabase
    .from("electricians")
    .select("business_name, logo_url")
    .eq("id", user.id)
    .maybeSingle();

  const businessName = electrician?.business_name ?? "Your business";
  const initial = (businessName[0] || "T").toUpperCase();

  const brandHeader = (
    <div className="flex items-center gap-3">
      {electrician?.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={electrician.logo_url}
          alt={businessName}
          className="h-9 w-9 rounded-full bg-canvas object-cover"
        />
      ) : (
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-[15px] font-medium text-white">
          {initial}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold text-ink">{businessName}</p>
        <p className="text-[12px] text-faint">Control center</p>
      </div>
    </div>
  );

  const signOutButton = (
    <form action={signOut}>
      <button
        type="submit"
        className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        <LogOut className="h-[18px] w-[18px]" strokeWidth={2} />
        <span>Sign out</span>
      </button>
    </form>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop sidebar — the control center is a wide-screen, desk-first hub. */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-paper lg:flex">
        <div className="px-5 py-5">{brandHeader}</div>
        <div className="mt-2 flex-1 overflow-y-auto">
          <DashboardNav />
        </div>
        <div className="border-t border-line px-3 py-3">{signOutButton}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
          {brandHeader}
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-full p-2 text-muted transition-colors hover:bg-canvas hover:text-ink"
              aria-label="Sign out"
            >
              <LogOut className="h-5 w-5" strokeWidth={2} />
            </button>
          </form>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

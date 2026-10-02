import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { settingsGroups } from "@/lib/nav";
import Page from "@/components/dashboard/Page";
import { ChevronRight } from "@/lib/icons";

export const dynamic = "force-dynamic";

/**
 * Settings landing. On desktop the grouped settings nav lives in the sidebar
 * (WEB-174), so this lists the same groups for phones and tablets, where it's the
 * page every settings screen's back arrow returns to. Each section is its own route
 * under /dashboard/settings/*.
 */
export default async function SettingsIndex() {
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");
  const groups = settingsGroups(ctx).filter((g) => g.items.length > 0);

  return (
    <Page breadcrumb={[{ label: "Settings" }]} title="Settings">
      <div className="max-w-xl space-y-6 pb-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 px-1 text-[12px] font-medium text-faint">{g.title}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {g.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-canvas active:bg-canvas"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink lg:text-[13px]">
                        {item.label}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Page>
  );
}

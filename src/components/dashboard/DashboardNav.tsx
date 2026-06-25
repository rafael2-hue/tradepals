"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "@/lib/icons";
import { primaryNav, workspaceNav, type NavItem } from "@/lib/nav";
import { TYPE } from "@/lib/type-scale";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "./AuthProvider";
import SettingsNav from "./SettingsNav";

/**
 * The control-center sidebar nav (WEB-82). Inbox leads; the Workspace group
 * (Jobs · Projects · Customers · Tools) collapses. In Settings (WEB-118) the whole
 * sidebar swaps to the Admin & tools list with a "back to workspace". Only tabs
 * the account's tier + role can see render (lib/nav.ts).
 */
const SETTINGS_PREFIXES = [
  "/dashboard/settings",
  "/dashboard/money",
  "/dashboard/reporting",
  "/dashboard/team",
  "/dashboard/ai-training",
  "/dashboard/integrations",
  "/dashboard/developers",
  "/dashboard/network",
  "/dashboard/certificates/templates",
];

export default function DashboardNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const [open, setOpen] = useState(true);

  // Unread-messages badge on Inbox (WEB-147). Refetch on navigation so it clears
  // after the inbox is read.
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = createClient();
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      if (alive) setUnread(count ?? 0);
    })();
    return () => {
      alive = false;
    };
  }, [pathname]);

  // WEB-118 / WEB-174 — Settings swaps the sidebar to the grouped, searchable
  // settings navigation.
  if (SETTINGS_PREFIXES.some((p) => pathname.startsWith(p))) {
    return <SettingsNav />;
  }

  const primary = primaryNav(ctx);
  const workspace = workspaceNav(ctx);
  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {primary.map((item) => (
        <NavLink
          key={item.href}
          item={item}
          pathname={pathname}
          badge={item.href === "/dashboard/inbox" ? unread : 0}
        />
      ))}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`mt-3 flex w-full items-center justify-between px-3 pb-1 ${TYPE.sectionLabel} text-faint hover:text-muted`}
      >
        <span>Workspace</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open ? workspace.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />) : null}
    </nav>
  );
}

function NavLink({ item, pathname, badge = 0 }: { item: NavItem; pathname: string; badge?: number }) {
  const { href, label, icon: Icon } = item;
  const active = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${TYPE.navItem} transition-colors ${
        active ? "bg-line text-ink" : "text-muted hover:bg-line hover:text-ink"
      }`}
    >
      <Icon size={15} strokeWidth={2} className="shrink-0" />
      <span>{label}</span>
      {badge > 0 ? (
        <span className="ml-auto rounded-full bg-ink px-1.5 py-0.5 text-[11px] font-medium leading-none text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

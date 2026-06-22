"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { primaryNav, workspaceNav, settingsNav, type NavItem } from "@/lib/nav";
import { TYPE } from "@/lib/type-scale";
import { useAuth } from "./AuthProvider";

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
];

export default function DashboardNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const [open, setOpen] = useState(true);

  // WEB-118 — Settings swaps the sidebar to the admin/run-the-business tools.
  if (SETTINGS_PREFIXES.some((p) => pathname.startsWith(p))) {
    return (
      <nav className="flex flex-col gap-0.5 px-3">
        <Link
          href="/dashboard/inbox"
          className={`flex items-center gap-2 rounded-xl px-3 py-2 ${TYPE.item} text-muted transition-colors hover:bg-line hover:text-ink`}
        >
          <ChevronLeft size={14} strokeWidth={2} className="shrink-0" />
          Back to workspace
        </Link>
        <p className={`mt-3 px-3 pb-1 ${TYPE.sectionLabel} text-faint`}>Admin &amp; tools</p>
        {settingsNav(ctx).map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>
    );
  }

  const primary = primaryNav(ctx);
  const workspace = workspaceNav(ctx);
  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {primary.map((item) => (
        <NavLink key={item.href} item={item} pathname={pathname} />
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

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const { href, label, icon: Icon } = item;
  const active = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${TYPE.item} transition-colors ${
        active ? "bg-line text-ink" : "text-muted hover:bg-line hover:text-ink"
      }`}
    >
      <Icon size={14} strokeWidth={2} className="shrink-0" />
      <span>{label}</span>
    </Link>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { primaryNav, workspaceNav, type NavItem } from "@/lib/nav";
import { useAuth } from "./AuthProvider";

/**
 * The control-center sidebar nav (WEB-82). Inbox leads; the Workspace group
 * (Jobs · Projects · Customers · Tools) collapses. Admin tools live in Settings,
 * not here. Only tabs the account's tier + role can see render (lib/nav.ts).
 */
export default function DashboardNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const primary = primaryNav(ctx);
  const workspace = workspaceNav(ctx);
  const [open, setOpen] = useState(true);

  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {primary.map((item) => (
        <NavLink key={item.href} item={item} pathname={pathname} />
      ))}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-3 flex w-full items-center gap-1 px-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-faint hover:text-muted"
      >
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "" : "-rotate-90"}`} />
        Workspace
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
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] transition-colors ${
        active ? "bg-brand-50 font-medium text-brand-700" : "text-muted hover:bg-paper hover:text-ink"
      }`}
    >
      <Icon size={14} strokeWidth={2} className="shrink-0" />
      <span>{label}</span>
    </Link>
  );
}

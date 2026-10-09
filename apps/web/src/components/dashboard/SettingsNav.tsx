"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, Search } from "@/lib/icons";
import { settingsGroups } from "@/lib/nav";
import { TYPE } from "@/lib/type-scale";
import { useAuth } from "./AuthProvider";
import { useSidebarCollapsed } from "./sidebar-context";

/**
 * Settings side-navigation (WEB-174). When in Settings the sidebar swaps to this:
 * a search box + sections grouped under headers (Personal · Company & admin ·
 * Business), each a row with a neutral icon. Mixes the new settings sub-pages with
 * the existing admin surfaces, gated by tier/role via settingsGroups(ctx).
 */
export default function SettingsNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const collapsed = useSidebarCollapsed();
  const [q, setQ] = useState("");

  const groups = settingsGroups(ctx);
  const needle = q.trim().toLowerCase();
  const visible = needle
    ? groups
        .map((g) => ({ ...g, items: g.items.filter((i) => i.label.toLowerCase().includes(needle)) }))
        .filter((g) => g.items.length > 0)
    : groups;

  // Icon-rail variant: "back" + each setting as a centred icon; no search box, no
  // group headers (labels live in the tooltip). Groups separate by spacing only.
  if (collapsed) {
    return (
      <nav className="flex flex-col items-center gap-1 px-2">
        <Link
          href="/dashboard/inbox"
          title="Back to workspace"
          aria-label="Back to workspace"
          className={`flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-line hover:text-ink`}
        >
          <ChevronLeft size={16} strokeWidth={2} className="shrink-0" />
        </Link>
        {groups.map((g) => (
          <div key={g.title} className="mt-2 flex flex-col items-center gap-1">
            {g.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                    active ? "bg-line text-ink" : "text-muted hover:bg-line hover:text-ink"
                  }`}
                >
                  <item.icon size={16} strokeWidth={2} className="shrink-0" />
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-2 px-3">
      <Link
        href="/dashboard/inbox"
        className={`flex items-center gap-2 rounded-xl px-3 py-2 ${TYPE.navItem} text-muted transition-colors hover:bg-line hover:text-ink`}
      >
        <ChevronLeft size={15} strokeWidth={2} className="shrink-0" />
        Back to workspace
      </Link>

      <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2">
        <Search className="h-3.5 w-3.5 shrink-0 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search settings"
          className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
        />
      </div>

      {visible.map((g) => (
        <div key={g.title} className="mt-1">
          <p className={`px-3 pb-1 ${TYPE.navSection} text-faint`}>{g.title}</p>
          {g.items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${TYPE.navItem} transition-colors ${
                  active ? "bg-line text-ink" : "text-muted hover:bg-line hover:text-ink"
                }`}
              >
                <item.icon size={15} strokeWidth={2} className="shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}

      {visible.length === 0 ? <p className="px-3 py-3 text-[13px] text-faint">No settings match “{q}”.</p> : null}
    </nav>
  );
}

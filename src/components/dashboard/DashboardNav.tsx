"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { visibleNavSections } from "@/lib/nav";
import { useAuth } from "./AuthProvider";

/**
 * The control-center sidebar nav (WEB-32, regrouped WEB-74). "My Work" leads
 * with the day-to-day workflow; "More Tools" holds the run-the-business depth.
 * Only the tabs the account's tier + role can see render (gating in lib/nav.ts).
 */
export default function DashboardNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const sections = visibleNavSections(ctx);

  return (
    <nav className="flex flex-col gap-5 px-3">
      {sections.map((section) => (
        <div key={section.key} className="flex flex-col gap-0.5">
          <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-faint">{section.label}</p>
          {section.items.map(({ href, label, icon: Icon }) => {
            const active = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] transition-colors ${
                  active ? "bg-brand-50 font-medium text-brand-700" : "text-muted hover:bg-paper hover:text-ink"
                }`}
              >
                <Icon size={14} strokeWidth={2} className="shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

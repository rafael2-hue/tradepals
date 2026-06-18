"use client";

import Link from "next/link";
import { Settings, LogOut, ChevronDown } from "lucide-react";
import { TIER_LABEL } from "@/lib/access";
import { useAuth } from "./AuthProvider";
import GlobalSearch from "./GlobalSearch";
import { signOut } from "@/app/dashboard/actions";

/**
 * Control-center top bar (WEB-32): global search + account menu. The account
 * menu carries Settings + sign-out and shows the plan/role so it's obvious which
 * account + tier you're signed into.
 */
export default function TopBar() {
  const { ctx, isAdmin } = useAuth();
  const initial = (ctx.businessName[0] || "T").toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex-1">
        <GlobalSearch />
      </div>

      <details className="group relative">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-line py-1 pl-1 pr-2.5 hover:bg-canvas">
          {ctx.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ctx.logoUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-[13px] font-medium text-white">
              {initial}
            </span>
          )}
          <ChevronDown className="h-4 w-4 text-faint" />
        </summary>

        <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-paper shadow-lift">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-[14px] font-semibold text-ink">{ctx.businessName}</p>
            <p className="truncate text-[12px] text-faint">{ctx.email}</p>
            <div className="mt-2 flex gap-1.5">
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                {TIER_LABEL[ctx.tier]} plan
              </span>
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">
                {isAdmin ? (ctx.role === "owner" ? "Owner" : "Admin") : "Employee"}
              </span>
            </div>
          </div>

          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 px-4 py-2.5 text-[14px] text-muted hover:bg-canvas hover:text-ink"
          >
            <Settings className="h-[18px] w-[18px]" strokeWidth={2} />
            Settings
          </Link>

          <form action={signOut} className="border-t border-line">
            <button
              type="submit"
              className="flex w-full items-center gap-3 px-4 py-2.5 text-[14px] text-muted hover:bg-canvas hover:text-ink"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={2} />
              Sign out
            </button>
          </form>
        </div>
      </details>
    </header>
  );
}

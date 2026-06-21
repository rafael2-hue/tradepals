"use client";

import Link from "next/link";
import { useRef } from "react";
import { Settings, LogOut, ChevronDown, Users, ArrowLeftRight } from "lucide-react";
import { TIER_LABEL } from "@/lib/access";
import { TYPE } from "@/lib/type-scale";
import { useAuth } from "./AuthProvider";
import { signOut } from "@/app/dashboard/actions";

/**
 * Top-left profile menu (WEB-82) — profile management only: Settings, invite &
 * manage members, switch workspace, log out. The admin/run-the-business tools
 * live inside the Settings page, not here. Closes on pick (WEB-96).
 */
export default function ProfileMenu() {
  const { ctx, isAdmin } = useAuth();
  const initial = (ctx.businessName[0] || "T").toUpperCase();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (detailsRef.current) detailsRef.current.open = false;
  };

  const itemCls = `flex items-center gap-3 px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`;

  return (
    <details ref={detailsRef} className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-2 py-2 hover:bg-paper">
        {ctx.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.logoUrl} alt="" className="h-9 w-9 rounded-full bg-canvas object-cover" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-[15px] font-medium text-white">
            {initial}
          </span>
        )}
        <div className="min-w-0 flex-1 text-left">
          <p className={`truncate ${TYPE.trigger} text-ink`}>{ctx.businessName}</p>
          <p className="text-[12px] text-faint">Control center</p>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-faint transition-transform group-open:rotate-180" />
      </summary>

      <div
        onClick={close}
        className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-2xl border border-line bg-paper shadow-lift"
      >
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

        <div className="py-1">
          <Link href="/dashboard/settings" className={itemCls}>
            <Settings className="h-[18px] w-[18px]" strokeWidth={2} /> Settings
          </Link>
          {isAdmin ? (
            <Link href="/dashboard/team" className={itemCls}>
              <Users className="h-[18px] w-[18px]" strokeWidth={2} /> Invite &amp; manage members
            </Link>
          ) : null}
          <button
            type="button"
            disabled
            title="Single workspace"
            className={`flex w-full cursor-default items-center gap-3 px-4 py-2.5 ${TYPE.item} text-faint`}
          >
            <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={2} /> Switch workspace
          </button>
        </div>

        <form action={signOut} className="border-t border-line">
          <button type="submit" className={`flex w-full items-center gap-3 px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`}>
            <LogOut className="h-[18px] w-[18px]" strokeWidth={2} /> Log out
          </button>
        </form>
      </div>
    </details>
  );
}

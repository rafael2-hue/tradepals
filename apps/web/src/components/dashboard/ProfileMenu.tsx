"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ChevronDown, User } from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import { useAuth } from "./AuthProvider";
import { signOut } from "@/app/dashboard/actions";
import { resetAnalytics } from "@/lib/analytics/client";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { useSidebarCollapsed } from "./sidebar-context";

/**
 * Log out button. It sits inside the Menu panel, which closes on any click
 * (Menu.tsx) — with a plain <form action> that unmounts the form before its
 * submit dispatches, so the sign-out often didn't fire (WEB logout bug). Instead
 * we call the action inside a transition (in-flight, so an unmount can't cancel
 * it) and stopPropagation so the menu stays open showing "Signing out…".
 */
function LogoutButton() {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        start(async () => {
          resetAnalytics(); // WEB-407 — clear PostHog identity so the next session isn't attributed to them
          await signOut();
        });
      }}
      disabled={pending}
      className={`flex w-full items-center whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink disabled:opacity-60`}
    >
      {pending ? "Signing out…" : "Log out"}
    </button>
  );
}

/**
 * Top-left profile menu (WEB-82) — profile management only. Built on the Menu
 * primitive (CLAUDE.md #10): dismissible, exclusive, closes on select. The trigger is
 * Square's business box (founder, 9 Oct 2026): an outlined box with the business's
 * picture (or a person icon) and its name.
 */
export default function ProfileMenu() {
  const { ctx, isAdmin } = useAuth();
  const collapsed = useSidebarCollapsed();
  const initial = (ctx.businessName[0] || "T").toUpperCase();
  const itemCls = `flex items-center whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`;

  return (
    <Menu>
      <MenuButton
        title={collapsed ? ctx.businessName : undefined}
        className={
          collapsed
            ? "flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-paper data-[open]:bg-paper"
            : "flex h-11 w-full items-center gap-2.5 rounded-xl border border-line px-3 transition-colors hover:bg-paper data-[open]:bg-paper"
        }
      >
        {(open) => (
          <>
            {/* The business's picture when it has one; otherwise Square's person icon. */}
            {ctx.avatarUrl ?? ctx.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(ctx.avatarUrl ?? ctx.logoUrl) as string} alt="" className="h-6 w-6 shrink-0 rounded-full bg-canvas object-cover" />
            ) : (
              <User size={20} weight="regular" className="shrink-0 text-ink" aria-label={initial} />
            )}
            {!collapsed ? (
              <>
                <span className="min-w-0 flex-1 truncate text-left text-[14px] font-medium text-ink">
                  {ctx.businessName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-faint transition-transform ${open ? "rotate-180" : ""}`}
                />
              </>
            ) : null}
          </>
        )}
      </MenuButton>

      {/* Collapsed rail: portal the panel to <body> so it escapes the rail's
          `transform` (which otherwise becomes the containing block for the fixed
          backdrop + clips positioning) and opens at full readable width, anchored
          to the trigger. Expanded stays non-portal (identical to before). */}
      <MenuItems side="bottom" align="start" width={256} portal={collapsed}>
        <div className="px-4 pb-2.5 pt-3">
          <p className="truncate text-[13px] font-semibold text-ink">{ctx.businessName}</p>
          <p className="truncate text-[12px] text-faint">{ctx.email}</p>
          <div className="mt-2 flex gap-1.5">
            {/* WEB-326: plan badge removed — PAYG has no plans. Role badge stays. */}
            <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">
              {isAdmin ? (ctx.role === "owner" ? "Owner" : "Admin") : "Employee"}
            </span>
          </div>
        </div>

        <div className="py-1">
          <Link href="/dashboard/settings" className={itemCls}>
            Settings
          </Link>
          {isAdmin ? (
            <Link href="/dashboard/team" className={itemCls}>
              Invite &amp; manage members
            </Link>
          ) : null}
          <button
            type="button"
            disabled
            title="Single workspace"
            className={`flex w-full cursor-default items-center whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-faint`}
          >
            Switch workspace
          </button>
        </div>

        <div className="mt-1">
          <LogoutButton />
        </div>
      </MenuItems>
    </Menu>
  );
}

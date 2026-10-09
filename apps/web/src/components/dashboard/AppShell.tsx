"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CreditCard, PanelLeft, PanelRight, Sparkles } from "@/lib/icons";
import { deriveAccess } from "@/lib/access";
import { SidebarCtx } from "./sidebar-context";
import { useAuth } from "./AuthProvider";
import ProfileMenu from "./ProfileMenu";
import GlobalSearch from "./GlobalSearch";
import DashboardNav from "./DashboardNav";
import HelpMenu from "./HelpMenu";
import FeedbackButton from "./FeedbackButton";
import AssistantDock from "./AssistantDock";
import MobileTabBar from "./MobileTabBar";
import FinishDetails from "./FinishDetails";
import NotificationsButton from "./NotificationsButton";
import Tip from "./Tip";
import FeatureIntroGate from "./FeatureIntro";

/**
 * App shell (WEB-103 + WEB-100): the canvas frame + a resizable/collapsible
 * sidebar, Linear-style. The frame is onyx with white symbols (.app-frame, 9 Oct 2026).
 *  • The resize handle IS the canvas's left edge — drag to resize, click to collapse.
 *  • `[` toggles collapse; width + collapsed state persist in localStorage.
 *  • Collapse = an icon-only RAIL (~56px), NOT hidden: the sidebar stays visible
 *    showing just centred icons (labels via tooltip). The collapse/expand control
 *    is the last icon in the bottom row.
 *  • Laid out like Square's sidebar (founder, 9 Oct 2026), on our black frame: the
 *    business box and a search field at the top, the nav, then a row of icon buttons
 *    (notifications, feedback, help, SPARK, collapse) with their names on hover, and
 *    Take payment (a new invoice) at the very bottom.
 *  • Shown from md (768px) up, so iPads get the sidebar too; phones keep the bottom bar.
 */
const MIN = 180;
const MAX = 400;
const DEFAULT = 248;
const RAIL = 56; // collapsed icon-rail width

function SidebarInner({
  width,
  collapsed,
  onToggle,
}: {
  width: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { ctx } = useAuth();
  const canTakePayment = deriveAccess(ctx).can("view_financials");
  const tipSide = collapsed ? "right" : "top";
  return (
    <SidebarCtx.Provider value={{ collapsed }}>
      <div
        className="flex h-full flex-col"
        style={{ width, transform: collapsed ? "translateX(6px)" : undefined }}
      >
        {/* The business, then search. Rail: stacked + centred, icon-only. */}
        <div className={collapsed ? "flex flex-col items-center gap-1.5 px-2 pt-4" : "flex flex-col gap-2.5 px-3 pt-4"}>
          <ProfileMenu />
          <GlobalSearch field={!collapsed} />
        </div>
        <div className="mt-3 flex-1 overflow-y-auto pb-2">
          <DashboardNav />
        </div>
        {/* The bottom row of icon buttons (names on hover), then Take payment. The row's
            menus render as icons whatever the sidebar's state, so they're wrapped as
            "collapsed"; their panels open above, anchored to the icon. */}
        <div
          className={
            collapsed
              ? "flex shrink-0 flex-col items-center border-t border-line px-2 pt-3 pb-[var(--footer-y)]"
              : "shrink-0 border-t border-line px-3 pt-3 pb-[var(--footer-y)]"
          }
        >
          <SidebarCtx.Provider value={{ collapsed: true }}>
            <div className={collapsed ? "flex flex-col items-center gap-1" : "flex items-center justify-center gap-2"}>
              <NotificationsButton tipSide={tipSide} tipAlign="start" />
              <FeedbackButton tipSide={tipSide} />
              <HelpMenu tipSide={tipSide} />
              {/* SPARK (the assistant) is coming soon: an icon with its name, no action yet. */}
              <span
                role="button"
                aria-disabled="true"
                aria-label="Ask SPARK, coming soon"
                className="group/tip relative flex h-9 w-9 cursor-default select-none items-center justify-center rounded-full text-faint"
              >
                <Sparkles size={18} weight="regular" />
                <Tip label="Ask SPARK · coming soon" side={tipSide} />
              </span>
              <button
                type="button"
                onClick={onToggle}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="group/tip relative hidden h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper md:flex"
              >
                {collapsed ? <PanelRight size={18} weight="regular" /> : <PanelLeft size={18} weight="regular" />}
                <Tip label={collapsed ? "Expand  [" : "Collapse  ["} side={tipSide} />
              </button>
            </div>
          </SidebarCtx.Provider>
          {canTakePayment ? (
            collapsed ? (
              <Link
                href="/dashboard/invoices/new"
                aria-label="Take payment"
                className="group/tip relative mt-2 flex h-9 w-9 items-center justify-center rounded-full bg-paper text-ink transition-colors hover:bg-line"
              >
                <CreditCard size={18} weight="regular" />
                <Tip label="Take payment" side="right" />
              </Link>
            ) : (
              <Link
                href="/dashboard/invoices/new"
                className="mt-3 flex h-10 w-full items-center justify-center rounded-full bg-paper text-[14px] font-medium text-ink transition-colors hover:bg-line"
              >
                Take payment
              </Link>
            )
          ) : null}
        </div>
      </div>
    </SidebarCtx.Provider>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [width, setWidth] = useState(DEFAULT);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const widthRef = useRef(DEFAULT);
  
  // Lock the browser's own scrolling while the app is up (globals.css .app-shell).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("app-shell");
    return () => root.classList.remove("app-shell");
  }, []);

  useEffect(() => {
    const w = parseInt(localStorage.getItem("tp.sidebar.width") || "", 10);
    if (!Number.isNaN(w)) {
      const cw = Math.min(MAX, Math.max(MIN, w));
      widthRef.current = cw;
      setWidth(cw);
    }
    setCollapsed(localStorage.getItem("tp.sidebar.collapsed") === "1");
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem("tp.sidebar.collapsed", next ? "1" : "0");
      return next;
    });
  }, []);

  // `[` toggles collapse (ignore while typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      e.preventDefault();
      toggle();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  function onHandleMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = widthRef.current;
    let moved = false;
    setDragging(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function move(ev: MouseEvent) {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 3) moved = true;
      const next = Math.min(MAX, Math.max(MIN, startW + dx));
      widthRef.current = next;
      setWidth(next);
    }
    function up() {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setDragging(false);
      if (moved) localStorage.setItem("tp.sidebar.width", String(widthRef.current));
      else toggle(); // a click (no drag) collapses
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-frame">
      {/* Row: sidebar + canvas. The mobile tab bar is a sibling BELOW this row (in
          normal flow), so the white square can never render under the icons — no
          fixed overlay, no iOS 100vh / safe-area overlap. Desktop: the tab bar is
          md:hidden (zero height), so this row fills the screen as before. */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* In-flow sidebar (desktop). Collapsed → a narrow icon rail (RAIL), not hidden. */}
        <div
          style={{ width: collapsed ? RAIL : width }}
          className="app-frame relative z-20 hidden shrink-0 md:block"
        >
        <SidebarInner width={collapsed ? RAIL : width} collapsed={collapsed} onToggle={toggle} />
      </div>

      {/* Canvas area. The tab bar is a sibling below this row, so the white square's
          bottom edge sits above the icons automatically — the padding here is just the
          gap between the square and the tab bar (a touch larger below lg for breathing
          room). */}
      {/* Phones: the page is the screen, edge to edge, like Square; the frame and its
          grey gutter are desktop only. */}
      <div className="relative min-w-0 flex-1 overflow-hidden md:p-3">
        {/* Resize handle aligned to the white square's left edge + height (WEB-156).
            Anchored at the container's left padding (= the square's edge): w-4/w-6 with
            mx-auto centres the hover line on the edge (8px / 12px); top-2/3 → bottom-16
            matches the square (above the Ask-pill gutter). Half the hit area sits in the
            gutter so the drag stays grabbable; z-30 keeps it over the square. */}
        {!collapsed ? (
          <div
            onMouseDown={onHandleMouseDown}
            title="Drag to resize · Click to collapse  ["
            className="app-frame group absolute bottom-2 left-0 top-2 z-30 hidden w-4 cursor-col-resize sm:bottom-3 sm:top-3 sm:w-6 md:block"
          >
            {/* Hover hint (WEB-143/156): a thin line in the standard `line` grey, inset
                from top/bottom so it stays clear of the square's rounded corners. The
                wrapper keeps full height so the whole edge stays grabbable. */}
            <div
              className={`absolute inset-y-4 left-1/2 w-px -translate-x-1/2 transition-colors ${
                dragging ? "bg-ink/30" : "bg-line group-hover:bg-ink/30"
              }`}
            />
            {/* Collapse toggle (WEB-302): a small rounded-square chip centred on the
                divider, hidden until you hover the edge (or focus it). stopPropagation on
                mousedown so it doesn't also trigger the handle's click-to-collapse. */}
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={toggle}
              title="Collapse sidebar  ["
              aria-label="Collapse sidebar"
              className="absolute left-1/2 top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 scale-90 cursor-pointer items-center justify-center rounded-md bg-paper text-muted opacity-0 transition-all duration-150 hover:bg-canvas hover:text-ink focus-visible:scale-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 group-hover:scale-100 group-hover:opacity-100"
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <main className="relative h-full overflow-hidden bg-paper md:rounded-2xl md:shadow-soft">
          {/* First visit to an area: its intro shows over the page (FeatureIntro.tsx). */}
          <FeatureIntroGate>{children}</FeatureIntroGate>
        </main>

        {/* Assistant launcher — pinned bottom-right in the canvas bottom gutter (WEB-139). */}
        <AssistantDock />

        {/* The sidebar collapse control lives in the sidebar footer (above Feedback);
            `[` also toggles it. Collapse = icon rail, so no in-canvas toggle needed. */}
        </div>
      </div>

      {/* Phones (below md): the bottom tab bar as an in-flow row at the very
          bottom (surfaceless — icons on the app background). "More" opens the full
          menu. iPad and desktop: md:hidden collapses this row to zero height. */}
      <MobileTabBar />
      <FinishDetails />
    </div>
  );
}

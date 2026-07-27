"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PanelLeft, PanelRight, Sparkles } from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import { SidebarCtx } from "./sidebar-context";
import ProfileMenu from "./ProfileMenu";
import GlobalSearch from "./GlobalSearch";
import DashboardNav from "./DashboardNav";
import HelpMenu from "./HelpMenu";
import FeedbackButton from "./FeedbackButton";
import AssistantDock from "./AssistantDock";
import MobileTabBar from "./MobileTabBar";

/**
 * App shell (WEB-103 + WEB-100): the gray canvas frame + a resizable/collapsible
 * sidebar, Linear-style.
 *  • The resize handle IS the canvas's left edge — drag to resize, click to collapse.
 *  • `[` toggles collapse; width + collapsed state persist in localStorage.
 *  • Collapse = an icon-only RAIL (~56px), NOT hidden: the sidebar stays visible
 *    showing just centred icons (labels via tooltip). The collapse/expand control
 *    is the footer button (above Feedback); desktop (lg) only.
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
  return (
    <SidebarCtx.Provider value={{ collapsed }}>
      <div
        className="flex h-full flex-col"
        style={{ width, transform: collapsed ? "translateX(6px)" : undefined }}
      >
        {/* Profile + search. Rail: stacked + centred, icon-only. */}
        <div
          className={
            collapsed
              ? "flex flex-col items-center gap-1 px-2 pt-4"
              : "flex items-center gap-1 px-3 pt-4"
          }
        >
          <div className={collapsed ? "" : "min-w-0 flex-1"}>
            <ProfileMenu />
          </div>
          <GlobalSearch />
        </div>
        {/* Global "Ask SPARK" launcher (WEB-465). Home held the old command-bar entry
            point; with Home gone, SPARK needs an always-available home. This opens the
            non-modal assistant dock from anywhere via openAssistant() → OPEN_ASSISTANT_EVENT.
            Neutral / onyx styling — NOT blue (blue is money-only). It lives here in the
            shell (above DashboardNav) so it also shows in the Settings sidebar mode.
            In the rail it collapses to just the Sparkles icon (no "Coming soon" pill).
            INTERIM placement — the permanent home for the SPARK launcher is a design call. */}
        <div className={collapsed ? "flex justify-center px-2 pt-2" : "px-3 pt-2"}>
          <button
            type="button"
            disabled
            aria-disabled="true"
            title={collapsed ? "Ask SPARK — coming soon" : "Coming soon"}
            className={
              collapsed
                ? "flex h-9 w-9 cursor-default select-none items-center justify-center rounded-lg text-faint"
                : `flex w-full cursor-default select-none items-center gap-2.5 rounded-lg px-2 py-1.5 ${TYPE.navItem} text-faint`
            }
          >
            <Sparkles size={collapsed ? 16 : 15} strokeWidth={2} className="shrink-0" />
            {!collapsed ? (
              <>
                <span>Ask SPARK</span>
                <span className="ml-auto rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white">
                  Coming soon
                </span>
              </>
            ) : null}
          </button>
        </div>
        <div className="mt-1 flex-1 overflow-y-auto pb-2">
          <DashboardNav />
        </div>
        <div
          className={
            collapsed
              ? "flex shrink-0 flex-col items-center px-2 pt-2 pb-[var(--footer-y)]"
              : "shrink-0 px-3 pt-2 pb-[var(--footer-y)]"
          }
        >
          {/* Collapse / expand — the primary collapse control (icon-rail). Desktop
              only; the mobile drawer never collapses. Sits directly above Feedback. */}
          <button
            type="button"
            onClick={onToggle}
            title={collapsed ? "Expand sidebar  [" : "Collapse sidebar  ["}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={
              collapsed
                ? "hidden h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-paper hover:text-ink lg:flex"
                : `hidden h-[var(--footer-row)] w-full items-center gap-2.5 rounded-xl px-3 ${TYPE.item} text-muted hover:bg-paper hover:text-ink lg:flex`
            }
          >
            {collapsed ? (
              <PanelRight size={16} strokeWidth={2} className="shrink-0" />
            ) : (
              <>
                <PanelLeft size={14} strokeWidth={2} className="shrink-0" />
                <span className="flex-1 text-left">Collapse</span>
              </>
            )}
          </button>
          <FeedbackButton />
          <HelpMenu />
        </div>
      </div>
    </SidebarCtx.Provider>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [width, setWidth] = useState(DEFAULT);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false); // narrow / mobile drawer (WEB-145)
  const widthRef = useRef(DEFAULT);
  const pathname = usePathname();

  // Close the mobile drawer on navigation + on Escape (rule #10).
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      {/* Row: sidebar + canvas. The mobile tab bar is a sibling BELOW this row (in
          normal flow), so the white square can never render under the icons — no
          fixed overlay, no iOS 100vh / safe-area overlap. Desktop: the tab bar is
          lg:hidden (zero height), so this row fills the screen as before. */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* In-flow sidebar (desktop). Collapsed → a narrow icon rail (RAIL), not hidden. */}
        <div
          style={{ width: collapsed ? RAIL : width }}
          className="relative hidden shrink-0 lg:block"
        >
        <SidebarInner width={collapsed ? RAIL : width} collapsed={collapsed} onToggle={toggle} />
      </div>

      {/* Canvas area. The tab bar is a sibling below this row, so the white square's
          bottom edge sits above the icons automatically — the padding here is just the
          gap between the square and the tab bar (a touch larger below lg for breathing
          room). */}
      <div className="relative min-w-0 flex-1 overflow-hidden p-2 pb-4 sm:p-3 sm:pb-4 lg:pb-3">
        {/* Resize handle aligned to the white square's left edge + height (WEB-156).
            Anchored at the container's left padding (= the square's edge): w-4/w-6 with
            mx-auto centres the hover line on the edge (8px / 12px); top-2/3 → bottom-16
            matches the square (above the Ask-pill gutter). Half the hit area sits in the
            gutter so the drag stays grabbable; z-30 keeps it over the square. */}
        {!collapsed ? (
          <div
            onMouseDown={onHandleMouseDown}
            title="Drag to resize · Click to collapse  ["
            className="group absolute bottom-2 left-0 top-2 z-30 hidden w-4 cursor-col-resize sm:bottom-3 sm:top-3 sm:w-6 lg:block"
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
              className="absolute left-1/2 top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 scale-90 cursor-pointer items-center justify-center rounded-md border border-line bg-paper text-muted opacity-0 shadow-button transition-all duration-150 hover:border-ink/20 hover:bg-canvas hover:text-ink focus-visible:scale-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 group-hover:scale-100 group-hover:opacity-100"
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <main className="h-full overflow-hidden rounded-2xl bg-paper shadow-soft">
          {children}
        </main>

        {/* Assistant launcher — pinned bottom-right in the canvas bottom gutter (WEB-139). */}
        <AssistantDock />

        {/* The sidebar collapse control lives in the sidebar footer (above Feedback);
            `[` also toggles it. Collapse = icon rail, so no in-canvas toggle needed. */}
        </div>
      </div>

      {/* Mobile / tablet (below lg): the bottom tab bar as an in-flow row at the very
          bottom (surfaceless — icons on the app background). "More" opens the full
          drawer. Desktop: lg:hidden collapses this row to zero height. */}
      <MobileTabBar onMore={() => setMobileOpen(true)} />
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      ) : null}
      <div
        // WEB-322 — the drawer reuses the stored desktop width (up to 400px),
        // which can swallow a phone screen; clamp it to 85vw on small screens.
        style={{ width: `min(${width}px, 85vw)` }}
        role="dialog"
        aria-modal="true"
        className={`fixed inset-y-0 left-0 z-50 bg-canvas shadow-lift transition-transform duration-200 ease-out lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarInner width={width} collapsed={false} onToggle={toggle} />
      </div>
    </div>
  );
}

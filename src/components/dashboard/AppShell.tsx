"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PanelLeft, List, Sparkles } from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import { openAssistant } from "@/lib/assistant-events";
import ProfileMenu from "./ProfileMenu";
import GlobalSearch from "./GlobalSearch";
import DashboardNav from "./DashboardNav";
import HelpMenu from "./HelpMenu";
import FeedbackButton from "./FeedbackButton";
import AssistantDock from "./AssistantDock";

/**
 * App shell (WEB-103 + WEB-100): the gray canvas frame + a resizable/collapsible
 * sidebar, Linear-style.
 *  • The resize handle IS the canvas's left edge — drag to resize, click to collapse.
 *  • `[` toggles collapse; width + collapsed state persist in localStorage.
 *  • When collapsed: a panel-toggle button shows top-left inside the canvas, and
 *    hovering the far-left screen edge peeks the sidebar as an auto-hiding overlay.
 */
const MIN = 180;
const MAX = 400;
const DEFAULT = 248;

function SidebarInner({ width }: { width: number }) {
  return (
    <div className="flex h-full flex-col" style={{ width }}>
      <div className="flex items-center gap-1 px-3 pt-4">
        <div className="min-w-0 flex-1">
          <ProfileMenu />
        </div>
        <GlobalSearch />
      </div>
      {/* Global "Ask SPARK" launcher (WEB-465). Home held the old command-bar entry
          point; with Home gone, SPARK needs an always-available home. This opens the
          non-modal assistant dock from anywhere via openAssistant() → OPEN_ASSISTANT_EVENT.
          Neutral / onyx styling — NOT blue (blue is money-only). It lives here in the
          shell (above DashboardNav) so it also shows in the Settings sidebar mode.
          INTERIM placement — the permanent home for the SPARK launcher is a design call. */}
      <div className="px-3 pt-2">
        <button
          type="button"
          onClick={() => openAssistant()}
          title="Ask SPARK"
          className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 ${TYPE.navItem} text-muted transition-colors hover:bg-line hover:text-ink`}
        >
          <Sparkles size={15} strokeWidth={2} className="shrink-0" />
          <span>Ask SPARK</span>
        </button>
      </div>
      <div className="mt-1 flex-1 overflow-y-auto pb-2">
        <DashboardNav />
      </div>
      <div className="shrink-0 px-3 pt-2 pb-[var(--footer-y)]">
        <FeedbackButton />
        <HelpMenu />
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [width, setWidth] = useState(DEFAULT);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [peek, setPeek] = useState(false);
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
    setPeek(false);
    setTransitioning(true);
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem("tp.sidebar.collapsed", next ? "1" : "0");
      return next;
    });
    window.setTimeout(() => setTransitioning(false), 220);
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
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* In-flow sidebar (desktop). Width 0 when collapsed. */}
      <div
        style={{ width: collapsed ? 0 : width }}
        className={`relative hidden shrink-0 lg:block ${
          collapsed || transitioning || dragging ? "overflow-hidden" : ""
        } ${dragging ? "" : "transition-[width] duration-200 ease-out"}`}
      >
        <SidebarInner width={width} />
      </div>

      {/* Canvas area — extra bottom gutter houses the Ask widget (WEB-139, rule #1). */}
      <div className="relative min-w-0 flex-1 overflow-hidden p-2 pb-16 sm:p-3 sm:pb-16">
        {/* Resize handle aligned to the white square's left edge + height (WEB-156).
            Anchored at the container's left padding (= the square's edge): w-4/w-6 with
            mx-auto centres the hover line on the edge (8px / 12px); top-2/3 → bottom-16
            matches the square (above the Ask-pill gutter). Half the hit area sits in the
            gutter so the drag stays grabbable; z-30 keeps it over the square. */}
        {!collapsed ? (
          <div
            onMouseDown={onHandleMouseDown}
            title="Drag to resize · Click to collapse  ["
            className="group absolute bottom-16 left-0 top-2 z-30 hidden w-4 cursor-col-resize sm:top-3 sm:w-6 lg:block"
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

        {/* Toggle button inside the canvas, top-left, when collapsed */}
        {collapsed ? (
          <button
            type="button"
            onClick={toggle}
            title="Open sidebar  ["
            aria-label="Open sidebar"
            className="absolute left-5 top-5 z-40 hidden h-9 w-9 items-center justify-center rounded-lg border border-line bg-paper text-muted hover:text-ink lg:flex"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Narrow / mobile (below lg): a persistent hamburger + overlay drawer, so the
          nav is openable at ANY width (WEB-145). Desktop path is unchanged. */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
        title="Open navigation"
        className="fixed left-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-lg bg-paper text-muted shadow-button hover:text-ink lg:hidden"
      >
        <List className="h-5 w-5" />
      </button>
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
        <SidebarInner width={width} />
      </div>

      {/* Hover-to-peek when collapsed: far-left trigger + sliding overlay (auto-hides) */}
      {collapsed ? (
        <>
          <div
            onMouseEnter={() => setPeek(true)}
            className="fixed inset-y-0 left-0 z-40 hidden w-3 lg:block"
            aria-hidden
          />
          <div
            onMouseLeave={() => setPeek(false)}
            style={{ width }}
            className={`fixed inset-y-0 left-0 z-50 hidden bg-canvas shadow-lift transition-transform duration-200 ease-out lg:block ${
              peek ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <SidebarInner width={width} />
          </div>
        </>
      ) : null}
    </div>
  );
}

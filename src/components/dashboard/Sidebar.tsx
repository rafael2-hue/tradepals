"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PanelLeft } from "lucide-react";
import ProfileMenu from "./ProfileMenu";
import GlobalSearch from "./GlobalSearch";
import DashboardNav from "./DashboardNav";
import HelpMenu from "./HelpMenu";

/**
 * Resizable + collapsible sidebar (WEB-103), Linear-style. The right-edge handle
 * drags to resize (clamped) and clicks to collapse; `[` toggles collapse. Width +
 * collapsed state persist in localStorage. The canvas (WEB-100) reflows via flex.
 */
const MIN = 180;
const MAX = 400;
const DEFAULT = 248;

export default function Sidebar() {
  const [width, setWidth] = useState(DEFAULT);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const widthRef = useRef(DEFAULT);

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
      else toggle(); // a click (no drag) collapses/expands
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  return (
    <>
      <aside
        style={{ width: collapsed ? 0 : width }}
        className={`relative hidden h-screen shrink-0 flex-col lg:flex ${
          collapsed || transitioning || dragging ? "overflow-hidden" : ""
        } ${dragging ? "" : "transition-[width] duration-200 ease-out"}`}
      >
        {/* Inner fixed-width column so contents slide cleanly during collapse. */}
        <div className="flex h-full flex-col" style={{ width }}>
          <div className="flex items-center gap-1 px-3 pt-4">
            <div className="min-w-0 flex-1">
              <ProfileMenu />
            </div>
            <GlobalSearch />
          </div>
          <div className="mt-1 flex-1 overflow-y-auto pb-2">
            <DashboardNav />
          </div>
          <div className="shrink-0 border-t border-line px-3 py-2">
            <HelpMenu />
          </div>
        </div>

        {/* Drag to resize · click to collapse */}
        <div
          onMouseDown={onHandleMouseDown}
          title="Drag to resize · Click to collapse  ["
          className="group absolute inset-y-0 right-0 z-20 w-2 cursor-col-resize"
        >
          <div className="absolute inset-y-0 right-0 w-px bg-line transition-colors group-hover:bg-brand-400" />
        </div>
      </aside>

      {collapsed ? (
        <button
          type="button"
          onClick={toggle}
          title="Expand sidebar  ["
          aria-label="Expand sidebar"
          className="fixed left-2 top-3 z-50 hidden h-9 w-9 items-center justify-center rounded-lg border border-line bg-paper text-muted shadow-lift hover:text-ink lg:flex"
        >
          <PanelLeft className="h-4 w-4" />
        </button>
      ) : null}
    </>
  );
}

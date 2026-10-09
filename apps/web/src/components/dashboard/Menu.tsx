"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

/**
 * Menu / popover primitive (CLAUDE.md #10). Dismissible + exclusive:
 *  • closes on outside-click (full-screen backdrop, which also blocks
 *    click-through to the app while open),
 *  • closes on Escape,
 *  • closes on select (any click inside the panel),
 *  • one open at a time (opening requires the backdrop click that closes others).
 *
 * In-house (no external dep available offline) but API-shaped so it can be
 * swapped for Radix/Headless UI later without touching callers. Never hand-roll
 * a dropdown again — compose Menu / MenuButton / MenuItems.
 *
 * `portal` (WEB-366) renders the panel into <body> anchored to the trigger, so a
 * long menu escapes any `overflow-hidden` ancestor (e.g. the canvas / PageHeader)
 * and shows every item uncut; it also caps to the viewport with an internal scroll.
 */
type MenuCtx = { open: boolean; setOpen: (v: boolean) => void; triggerRef: RefObject<HTMLButtonElement | null> };
const Ctx = createContext<MenuCtx | null>(null);

function useMenuCtx() {
  const c = useContext(Ctx);
  if (!c) throw new Error("Menu.* must be used inside <Menu>");
  return c;
}

/**
 * Close the enclosing Menu from inside its panel (WEB-447). For panels that must set
 * `closeOnClick={false}` because they hold a form (a click on an input would otherwise
 * dismiss them) but still need select-to-close on their list items.
 */
export function useMenuClose(): () => void {
  const { setOpen } = useMenuCtx();
  return () => setOpen(false);
}

export function Menu({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Ctx.Provider value={{ open, setOpen, triggerRef }}>
      <div className={`relative ${className}`}>{children}</div>
    </Ctx.Provider>
  );
}

export function MenuButton({
  children,
  className = "",
  ...rest
}: {
  children: ReactNode | ((open: boolean) => ReactNode);
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  const { open, setOpen, triggerRef } = useMenuCtx();
  return (
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      data-open={open || undefined}
      onClick={() => setOpen(!open)}
      className={className}
      {...rest}
    >
      {typeof children === "function" ? children(open) : children}
    </button>
  );
}

export function MenuItems({
  children,
  side = "bottom",
  align = "start",
  width,
  className = "",
  closeOnClick = true,
  portal = false,
}: {
  children: ReactNode;
  side?: "top" | "bottom";
  align?: "start" | "end";
  width?: number | string;
  className?: string;
  /** Menus close on select; set false for filter/view panels that stay open while adjusting. */
  closeOnClick?: boolean;
  /** Render into <body> anchored to the trigger, escaping `overflow-hidden` ancestors. */
  portal?: boolean;
}) {
  const { open, setOpen, triggerRef } = useMenuCtx();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  // Position the portalled panel against the trigger, and keep it there on
  // scroll/resize. The panel renders only once positioned (pos != null), so it
  // never flashes at 0,0.
  useEffect(() => {
    if (!open || !portal) return;
    function place() {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const style: React.CSSProperties = { position: "fixed" };
      if (width != null) style.width = width;
      if (side === "top") style.bottom = window.innerHeight - r.top + 6;
      else style.top = r.bottom + 6;
      if (align === "end") style.right = Math.max(8, window.innerWidth - r.right);
      else style.left = Math.max(8, r.left);
      const avail = side === "top" ? r.top - 16 : window.innerHeight - r.bottom - 16;
      style.maxHeight = Math.max(180, avail);
      setPos(style);
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, portal, side, align, width, triggerRef]);

  if (!open) return null;

  if (portal) {
    if (!pos) return null;
    return createPortal(
      <>
        {/* Backdrop — outside-click to close + blocks click-through while open. */}
        <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
        <div
          ref={ref}
          role="menu"
          onClick={closeOnClick ? () => setOpen(false) : undefined}
          style={pos}
          className={`z-50 overflow-y-auto overflow-x-hidden rounded-2xl bg-paper shadow-lift ${className}`}
        >
          {children}
        </div>
      </>,
      document.body,
    );
  }

  const style: React.CSSProperties = width ? { width } : {};
  if (side === "top") style.bottom = "calc(100% + 6px)";
  else style.top = "calc(100% + 6px)";

  return (
    <>
      {/* Backdrop — outside-click to close + blocks click-through while open. */}
      <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
      <div
        ref={ref}
        role="menu"
        onClick={closeOnClick ? () => setOpen(false) : undefined}
        style={style}
        className={`app-frame-pop absolute z-50 overflow-hidden rounded-2xl bg-paper shadow-lift ${
          align === "end" ? "right-0" : "left-0"
        } ${className}`}
      >
        {children}
      </div>
    </>
  );
}

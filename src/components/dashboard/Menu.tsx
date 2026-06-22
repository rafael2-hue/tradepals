"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
 */
type MenuCtx = { open: boolean; setOpen: (v: boolean) => void };
const Ctx = createContext<MenuCtx | null>(null);

function useMenuCtx() {
  const c = useContext(Ctx);
  if (!c) throw new Error("Menu.* must be used inside <Menu>");
  return c;
}

export function Menu({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Ctx.Provider value={{ open, setOpen }}>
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
  const { open, setOpen } = useMenuCtx();
  return (
    <button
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
}: {
  children: ReactNode;
  side?: "top" | "bottom";
  align?: "start" | "end";
  width?: number | string;
  className?: string;
  /** Menus close on select; set false for filter/view panels that stay open while adjusting. */
  closeOnClick?: boolean;
}) {
  const { open, setOpen } = useMenuCtx();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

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
        className={`absolute z-50 overflow-hidden rounded-2xl bg-paper shadow-lift ${
          align === "end" ? "right-0" : "left-0"
        } ${className}`}
      >
        {children}
      </div>
    </>
  );
}

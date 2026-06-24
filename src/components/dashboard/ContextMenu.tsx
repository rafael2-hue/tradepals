"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, DotsThree, type LucideIcon } from "@/lib/icons";

const CMCtx = createContext<{ flipLeft: boolean; close: () => void }>({ flipLeft: false, close: () => {} });
/** Close the open context menu (e.g. after a custom control like a date input). */
export const useCMClose = () => useContext(CMCtx).close;

/**
 * Right-click / ⋯ quick-edit menu (WEB-175). A cursor-anchored popover built in the
 * spirit of Menu.tsx but positioned at an x/y point (the `contextmenu` event, which
 * Mac two-finger-click fires) instead of under a button. Dismisses on outside-click,
 * Escape, and select. Property pickers are hover-flyout submenus (CMSub) that reuse
 * the WEB-176 status icons / avatars. One <ContextMenu> per table drives the active
 * row's menu.
 */
export type MenuPos = { x: number; y: number } | null;

export function useContextMenu<T>() {
  const [pos, setPos] = useState<MenuPos>(null);
  const [row, setRow] = useState<T | null>(null);
  const openAt = (e: { clientX: number; clientY: number; preventDefault: () => void }, r: T) => {
    e.preventDefault();
    setRow(r);
    setPos({ x: e.clientX, y: e.clientY });
  };
  const close = () => {
    setPos(null);
    setRow(null);
  };
  return { pos, row, openAt, close, isOpen: pos !== null };
}

const ROW =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted";
const PANEL = "rounded-2xl bg-paper p-1 shadow-lift";

export function ContextMenu({
  pos,
  onClose,
  children,
  width = 220,
}: {
  pos: MenuPos;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);

  // Clamp to the viewport once mounted (measure the real size).
  useEffect(() => {
    if (!pos) {
      setCoords(null);
      return;
    }
    const m = 8;
    const w = ref.current?.offsetWidth ?? width;
    const h = ref.current?.offsetHeight ?? 0;
    const left = pos.x + w + m > window.innerWidth ? Math.max(m, window.innerWidth - w - m) : pos.x;
    const top = h && pos.y + h + m > window.innerHeight ? Math.max(m, window.innerHeight - h - m) : pos.y;
    setCoords({ left, top });
  }, [pos, width]);

  useEffect(() => {
    if (!pos) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pos, onClose]);

  if (!pos) return null;
  // Submenus flip to the left when the menu opens on the right half of the screen.
  const flipLeft = pos.x > window.innerWidth / 2;

  return (
    <>
      <div
        className="fixed inset-0 z-[60]"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
        aria-hidden
      />
      <div
        ref={ref}
        role="menu"
        style={{ left: coords?.left ?? pos.x, top: coords?.top ?? pos.y, width }}
        className={`fixed z-[61] ${PANEL}`}
      >
        <CMCtx.Provider value={{ flipLeft, close: onClose }}>{children}</CMCtx.Provider>
      </div>
    </>
  );
}

export function CMItem({
  icon: Icon,
  children,
  onSelect,
  danger,
  disabled,
  keepOpen,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Don't auto-close on select (e.g. multi-pick). Default: close. */
  keepOpen?: boolean;
}) {
  const { close } = useContext(CMCtx);
  return (
    <button
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onSelect();
        if (!keepOpen) close();
      }}
      className={`${ROW} ${danger ? "text-red-600 hover:!text-red-700" : ""}`}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0 text-faint" /> : null}
      <span className="flex-1 text-left">{children}</span>
    </button>
  );
}

/**
 * A property picker as a hover-flyout submenu. The flyout sits inside `group/sub`
 * (with a transparent padding bridge) so moving onto it keeps it open; it flips to
 * the left edge when `flipLeft`.
 */
export function CMSub({
  icon: Icon,
  label,
  preview,
  children,
  width = 210,
}: {
  icon?: LucideIcon;
  label: string;
  preview?: ReactNode;
  children: ReactNode;
  width?: number;
}) {
  const { flipLeft } = useContext(CMCtx);
  return (
    <div className="group/sub relative">
      <button role="menuitem" className={ROW}>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-faint" /> : null}
        <span className="flex-1 text-left">{label}</span>
        {preview ? <span className="max-w-[90px] truncate text-faint">{preview}</span> : null}
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />
      </button>
      <div
        className={`invisible absolute top-0 z-[62] opacity-0 transition-opacity group-hover/sub:visible group-hover/sub:opacity-100 ${
          flipLeft ? "right-full pr-1" : "left-full pl-1"
        }`}
      >
        <div className={`${PANEL} max-h-72 overflow-y-auto`} style={{ width }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function CMLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pb-1 pt-1.5 text-[11px] font-medium text-faint">{children}</p>;
}

export function CMSep() {
  return <div className="my-1 h-px bg-line/60" />;
}

/** The hover-revealed ⋯ trigger for a row's trailing cell. */
export function RowDots({ onOpen, label = "Row actions" }: { onOpen: (e: React.MouseEvent) => void; label?: string }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onOpen(e);
      }}
      aria-label={label}
      title={label}
      className="flex h-7 w-7 items-center justify-center rounded-md text-faint opacity-0 transition-opacity hover:bg-paper hover:text-ink group-hover:opacity-100 data-[open]:opacity-100"
    >
      <DotsThree className="h-4 w-4" weight="bold" />
    </button>
  );
}

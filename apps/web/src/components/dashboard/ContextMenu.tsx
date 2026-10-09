"use client";

import { createContext, useContext, type ReactNode } from "react";
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { ChevronRight, DotsThree, type LucideIcon } from "@/lib/icons";

/**
 * Right-click / ⋯ quick-edit menus (WEB-175) — built on Radix UI per design rule #10
 * ("build on a popover primitive — never hand-rolled"). Radix gives us cursor
 * positioning, submenu collision/flip, keyboard nav, focus management and
 * Esc/outside-click dismissal for free — exactly what the hand-rolled first pass got
 * wrong.
 *
 * The right-click menu uses @radix-ui/react-context-menu (the `contextmenu` event,
 * which Mac two-finger-click fires); the hover ⋯ button uses
 * @radix-ui/react-dropdown-menu. Both render the SAME content: the CM* item
 * components read which Radix primitive set to use from KindCtx, so a consumer writes
 * the menu once and hands the same node to both <RowMenu> (right-click) and <RowDots>
 * (the ⋯ button). Headless — styled with Tailwind to match Menu.tsx (neutral,
 * restrained, on-system).
 */
type Kind = "context" | "dropdown";
const KindCtx = createContext<{ kind: Kind; close: () => void }>({ kind: "context", close: () => {} });

// ContextMenu* and DropdownMenu* expose identical sub-component APIs at runtime;
// cast to one type so JSX over the union stays simple (the props we use — onSelect,
// disabled, className, sideOffset, … — exist on both).
function prims(kind: Kind): typeof DropdownMenuPrimitive {
  return (kind === "context" ? ContextMenuPrimitive : DropdownMenuPrimitive) as unknown as typeof DropdownMenuPrimitive;
}

/** Dismiss the open menu (both primitives close on Escape via their dismiss layer). */
function dispatchClose() {
  if (typeof document !== "undefined") {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  }
}

/** Close the open menu from inside a custom control (e.g. a date input). */
export const useCMClose = () => useContext(KindCtx).close;

const ROW =
  "flex w-full cursor-default select-none items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] text-muted outline-none transition-colors data-[highlighted]:bg-canvas data-[highlighted]:text-ink data-[state=open]:bg-canvas data-[state=open]:text-ink data-[disabled]:pointer-events-none data-[disabled]:opacity-40";
const PANEL = "z-[61] min-w-[180px] rounded-2xl bg-paper p-1 shadow-lift";

/**
 * Wrap a row so right-click / two-finger-click opens its menu at the cursor. The
 * single child (e.g. a <tr>) becomes the Radix context-menu trigger (asChild — no
 * extra DOM, so table markup stays valid); `menu` is the shared menu content.
 */
export function RowMenu({
  children,
  menu,
  width = 210,
  disabled,
}: {
  children: ReactNode;
  menu: ReactNode;
  width?: number;
  disabled?: boolean;
}) {
  return (
    <ContextMenuPrimitive.Root>
      <ContextMenuPrimitive.Trigger asChild disabled={disabled}>
        {children}
      </ContextMenuPrimitive.Trigger>
      <ContextMenuPrimitive.Portal>
        <ContextMenuPrimitive.Content className={PANEL} style={{ width }} collisionPadding={8}>
          <KindCtx.Provider value={{ kind: "context", close: dispatchClose }}>{menu}</KindCtx.Provider>
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Portal>
    </ContextMenuPrimitive.Root>
  );
}

/** The hover-revealed ⋯ button for a row's trailing cell — opens the same menu. */
export function RowDots({
  menu,
  width = 210,
  label = "Row actions",
  alwaysVisible = false,
}: {
  menu: ReactNode;
  width?: number;
  label?: string;
  /** Stay visible without a hover-group parent (e.g. a header action). */
  alwaysVisible?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          aria-label={label}
          title={label}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-faint outline-none transition-opacity hover:bg-ink/5 hover:text-ink data-[state=open]:opacity-100 ${
            alwaysVisible ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <DotsThree className="h-4 w-4" weight="bold" />
        </button>
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content align="end" sideOffset={4} className={PANEL} style={{ width }} collisionPadding={8}>
          <KindCtx.Provider value={{ kind: "dropdown", close: dispatchClose }}>{menu}</KindCtx.Provider>
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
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
  const { kind } = useContext(KindCtx);
  const P = prims(kind);
  return (
    <P.Item
      disabled={disabled}
      onSelect={(e) => {
        if (keepOpen) e.preventDefault();
        onSelect();
      }}
      className={`${ROW} ${danger ? "text-red-600 data-[highlighted]:!text-red-700" : ""}`}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0 text-faint" /> : null}
      <span className="flex-1 text-left">{children}</span>
    </P.Item>
  );
}

/** A property picker as a Radix submenu (hover/keyboard, auto flip + collision). */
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
  const { kind } = useContext(KindCtx);
  const P = prims(kind);
  return (
    <P.Sub>
      <P.SubTrigger className={ROW}>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-faint" /> : null}
        <span className="flex-1 text-left">{label}</span>
        {preview ? <span className="max-w-[90px] truncate text-faint">{preview}</span> : null}
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />
      </P.SubTrigger>
      <P.Portal>
        <P.SubContent
          className={`${PANEL} max-h-72 overflow-y-auto`}
          style={{ width }}
          sideOffset={4}
          alignOffset={-4}
          collisionPadding={8}
        >
          {children}
        </P.SubContent>
      </P.Portal>
    </P.Sub>
  );
}

export function CMLabel({ children }: { children: ReactNode }) {
  const { kind } = useContext(KindCtx);
  const P = prims(kind);
  return <P.Label className="px-3 pb-1 pt-1.5 text-[11px] font-medium text-faint">{children}</P.Label>;
}

export function CMSep() {
  const { kind } = useContext(KindCtx);
  const P = prims(kind);
  return <P.Separator className="my-1 h-px bg-line/60" />;
}

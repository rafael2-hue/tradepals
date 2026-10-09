"use client";

import { SlidersHorizontal, Check } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import type { ColumnDef } from "@/lib/use-column-visibility";
import Tip from "./Tip";

type ColumnControls = {
  columns: ColumnDef[];
  isVisible: (key: string) => boolean;
  toggle: (key: string) => void;
  reset: () => void;
};

/**
 * The "Show columns" section (WEB-418) — the column show/hide list + reset, WITHOUT
 * its own popover, so it can be folded straight into an existing toolbar sliders
 * toggle (Jobs' View, Customers' Filter & view, …) alongside layout/filter/export.
 * Separates by spacing, not divider lines (rule #7); onyx check, no blue (#2/#6).
 */
export function ColumnOptions({ columns, isVisible, toggle, reset }: ColumnControls) {
  const toggleable = columns.filter((c) => !c.always);
  if (toggleable.length === 0) return null;
  return (
    <>
      <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-faint">Show columns</p>
      {toggleable.map((c) => {
        const on = isVisible(c.key);
        return (
          <button
            key={c.key}
            type="button"
            role="menuitemcheckbox"
            aria-checked={on}
            onClick={() => toggle(c.key)}
            className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <span className={on ? "text-ink" : ""}>{c.label}</span>
            {on ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : <span className="h-3.5 w-3.5 shrink-0" />}
          </button>
        );
      })}
      <button
        type="button"
        onClick={reset}
        className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] text-faint transition-colors hover:bg-canvas hover:text-ink"
      >
        Reset to default
      </button>
    </>
  );
}

/**
 * Standalone "Display properties" control (WEB-179) — a Linear-style sliders toggle
 * that opens the column options in its own popover. Used where the toolbar has a
 * dedicated Display button (Certificates, Projects). Where a sliders toggle already
 * exists (Jobs' View, Customers' Filter & view), fold <ColumnOptions> into it
 * instead of adding a second button. State + persistence come from useColumnVisibility.
 * Utility button style (#13); neutral icon, no blue (#6). Popover stays open while you
 * toggle (closeOnClick=false) and separates by spacing, not divider lines (#7/#10).
 */
export default function DisplayProperties({
  columns,
  isVisible,
  toggle,
  reset,
  label = true,
  buttonClassName,
}: ColumnControls & {
  /** Show the "Display" text label beside the icon (else icon-only). */
  label?: boolean;
  /** Override the trigger style — e.g. the round h-7 header-cluster button. */
  buttonClassName?: string;
}) {
  const toggleable = columns.filter((c) => !c.always);
  if (toggleable.length === 0) return null;

  return (
    <Menu>
      <MenuButton
        aria-label="Display properties"
        className={
          buttonClassName ??
          "flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink"
        }
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
        {label && !buttonClassName ? <span className="text-[12px] font-medium">Display</span> : null}
        {buttonClassName ? <Tip label="Display" align="end" /> : null}
      </MenuButton>
      <MenuItems align="end" width={220} closeOnClick={false} className="p-1.5">
        <ColumnOptions columns={columns} isVisible={isVisible} toggle={toggle} reset={reset} />
      </MenuItems>
    </Menu>
  );
}

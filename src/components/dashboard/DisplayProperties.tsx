"use client";

import { SlidersHorizontal, Check } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import type { ColumnDef } from "@/lib/use-column-visibility";

/**
 * Shared "Display properties" control for every data table (WEB-179) — a Linear-style
 * popover to choose which columns are visible. Built once and dropped into each table
 * (never re-implemented per table); state + persistence come from useColumnVisibility.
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
}: {
  columns: ColumnDef[];
  isVisible: (key: string) => boolean;
  toggle: (key: string) => void;
  reset: () => void;
  /** Show the "Display" text label beside the icon (else icon-only). */
  label?: boolean;
  /** Override the trigger style — e.g. the round h-7 header-cluster button (WEB-368). */
  buttonClassName?: string;
}) {
  const toggleable = columns.filter((c) => !c.always);
  if (toggleable.length === 0) return null;

  return (
    <Menu>
      <MenuButton
        aria-label="Display properties"
        title="Display properties"
        className={
          buttonClassName ??
          "flex h-8 items-center gap-1.5 rounded-full border border-line bg-paper px-3 text-[12px] font-medium text-muted shadow-button transition-colors hover:bg-canvas hover:text-ink data-[open]:text-ink"
        }
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
        {label && !buttonClassName ? <span className="text-[12px] font-medium">Display</span> : null}
      </MenuButton>
      <MenuItems align="end" width={220} closeOnClick={false} className="p-1.5">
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
      </MenuItems>
    </Menu>
  );
}

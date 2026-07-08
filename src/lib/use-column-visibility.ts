"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Shared column-visibility state for data tables (WEB-179). Built once and reused
 * by every table via the <DisplayProperties> control — never re-implemented per
 * table. The selection persists per-user-per-browser in localStorage (the "easy"
 * persistence path; no schema change). Hidden columns are stored as a key list.
 *
 * Columns marked `always` (the row's primary identifier) can never be hidden.
 */
export type ColumnDef = { key: string; label: string; always?: boolean };

const storageKeyFor = (tableKey: string) => `tp.cols.${tableKey}`;

export function useColumnVisibility(tableKey: string, columns: ColumnDef[]) {
  const storageKey = storageKeyFor(tableKey);
  // Default: everything visible (empty hidden set) — matches the SSR markup, so
  // there's no hydration mismatch; localStorage is applied after mount.
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const arr = JSON.parse(raw) as string[];
      const always = new Set(columns.filter((c) => c.always).map((c) => c.key));
      setHidden(new Set(arr.filter((k) => !always.has(k))));
    } catch {
      /* ignore malformed/unavailable storage */
    }
    // Re-read only when the table changes; column defs are stable per table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const write = useCallback(
    (next: Set<string>) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        /* ignore quota/unavailable */
      }
    },
    [storageKey],
  );

  const isVisible = useCallback((key: string) => !hidden.has(key), [hidden]);

  const toggle = useCallback(
    (key: string) => {
      const col = columns.find((c) => c.key === key);
      if (col?.always) return; // primary column can't be hidden
      setHidden((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        write(next);
        return next;
      });
    },
    [columns, write],
  );

  const reset = useCallback(() => {
    setHidden(new Set());
    write(new Set());
  }, [write]);

  return { isVisible, toggle, reset };
}

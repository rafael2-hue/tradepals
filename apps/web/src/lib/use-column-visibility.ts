"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

/**
 * Shared column-visibility state for data tables (WEB-179 / WEB-418). Built once and
 * reused by every table + its toolbar's Display control — never re-implemented per
 * table. The selection persists per-user-per-browser in localStorage (the "easy"
 * persistence path; no schema change). Hidden columns are stored as a key list.
 *
 * WEB-418 — a single external store per table (keyed by storageKey) instead of
 * per-hook React state, so the table body and the toolbar's "Show columns" popover
 * (two separate components) stay in lockstep. Before, each `useColumnVisibility`
 * call held its own state and they desynced.
 *
 * Columns marked `always` (the row's primary identifier) can never be hidden.
 */
export type ColumnDef = { key: string; label: string; always?: boolean };

const storageKeyFor = (tableKey: string) => `tp.cols.${tableKey}`;

/** Stable empty snapshot — the SSR + pre-hydration value (all columns visible), so
 *  the server markup matches the first client render (no hydration mismatch). */
const EMPTY: Set<string> = new Set();

type Store = { hidden: Set<string>; listeners: Set<() => void>; hydrated: boolean };
const stores = new Map<string, Store>();

function getStore(storageKey: string): Store {
  let s = stores.get(storageKey);
  if (!s) {
    s = { hidden: EMPTY, listeners: new Set(), hydrated: false };
    stores.set(storageKey, s);
  }
  return s;
}

/** Replace the hidden set (new reference → subscribers re-render), persist, notify. */
function setHidden(store: Store, next: Set<string>, storageKey: string) {
  store.hidden = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...next]));
  } catch {
    /* ignore quota/unavailable */
  }
  store.listeners.forEach((l) => l());
}

export function useColumnVisibility(tableKey: string, columns: ColumnDef[]) {
  const storageKey = storageKeyFor(tableKey);
  const store = getStore(storageKey);

  // Hydrate from localStorage once per table, post-mount (SSR renders the all-visible
  // default → no hydration mismatch), then notify every subscriber for this table.
  useEffect(() => {
    if (store.hydrated) return;
    store.hydrated = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const always = new Set(columns.filter((c) => c.always).map((c) => c.key));
      const next = new Set((JSON.parse(raw) as string[]).filter((k) => !always.has(k)));
      setHidden(store, next, storageKey);
    } catch {
      /* ignore malformed/unavailable storage */
    }
    // Re-read only when the table changes; column defs are stable per table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const subscribe = useCallback(
    (cb: () => void) => {
      store.listeners.add(cb);
      return () => store.listeners.delete(cb);
    },
    [store],
  );

  const hidden = useSyncExternalStore(
    subscribe,
    () => store.hidden,
    () => EMPTY,
  );

  const isVisible = useCallback((key: string) => !hidden.has(key), [hidden]);

  const toggle = useCallback(
    (key: string) => {
      const col = columns.find((c) => c.key === key);
      if (col?.always) return; // primary column can't be hidden
      const next = new Set(store.hidden);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      setHidden(store, next, storageKey);
    },
    [columns, store, storageKey],
  );

  const reset = useCallback(() => {
    setHidden(store, new Set(), storageKey);
  }, [store, storageKey]);

  return { isVisible, toggle, reset };
}

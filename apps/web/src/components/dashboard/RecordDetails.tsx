"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { PanelRight } from "@/lib/icons";
import Tip from "./Tip";

/**
 * Open-details state for record views (WEB-110 #9). The header's open-details
 * button toggles the right-hand panel; state persists in localStorage. The button
 * and the aside live under one provider, so the shared PageHeader's action slot
 * and the record body stay in sync.
 */
type Ctx = { open: boolean; toggle: () => void };
const RecordCtx = createContext<Ctx | null>(null);

export function RecordDetailsProvider({
  children,
  storageKey = "tp.record.details",
}: {
  children: ReactNode;
  storageKey?: string;
}) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setOpen(localStorage.getItem(storageKey) !== "0");
  }, [storageKey]);
  const toggle = () =>
    setOpen((o) => {
      const next = !o;
      localStorage.setItem(storageKey, next ? "1" : "0");
      return next;
    });
  return <RecordCtx.Provider value={{ open, toggle }}>{children}</RecordCtx.Provider>;
}

/** The open-details button for the page header's action cluster. */
export function OpenDetailsToggle() {
  const ctx = useContext(RecordCtx);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.toggle}
      aria-label="Toggle details panel"
      aria-pressed={ctx.open}
      className={`group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-ink/5 hover:text-ink ${
        ctx.open ? "bg-ink/5 text-ink" : "text-muted"
      }`}
    >
      <PanelRight className="h-4 w-4" strokeWidth={2} />
      <Tip label={ctx.open ? "Hide details" : "Show details"} align="end" />
    </button>
  );
}

/** The right-hand record panel; hidden when details are toggled off. */
export function RecordAside({ children }: { children: ReactNode }) {
  const ctx = useContext(RecordCtx);
  if (ctx && !ctx.open) return null;
  return <>{children}</>;
}

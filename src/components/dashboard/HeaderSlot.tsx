"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Portal a client editor's header actions into a server-rendered PageHeader cluster
 * (rule #16 · WEB-377). Used where the header is built in a SERVER component (the record
 * detail pages) but the primary actions (Save, etc.) live in a client editor that owns
 * their state — so the editor can't render the header itself the way the tool pages do.
 *
 * Wrap the page subtree in <HeaderSlotProvider>, drop <HeaderSlotTarget/> in the
 * PageHeader action cluster, and render the editor's buttons inside <HeaderSlot>. The
 * buttons live in the editor's render tree (so they re-render with its state) but appear
 * in the header DOM — and the header is pinned, so they stay put while the content scrolls.
 */
type Ctx = { target: HTMLElement | null; setTarget: (el: HTMLElement | null) => void };
const HeaderSlotCtx = createContext<Ctx | null>(null);

export function HeaderSlotProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return <HeaderSlotCtx.Provider value={{ target, setTarget }}>{children}</HeaderSlotCtx.Provider>;
}

/** Marks where portaled actions land — place inside the PageHeader action cluster. */
export function HeaderSlotTarget() {
  const ctx = useContext(HeaderSlotCtx);
  const set = ctx?.setTarget;
  // Stable ref callback (setTarget identity is stable) so it only fires on mount/unmount.
  const ref = useCallback((el: HTMLElement | null) => set?.(el), [set]);
  return <span ref={ref} className="contents" />;
}

/** A client editor renders its header actions through this; they portal into the target. */
export function HeaderSlot({ children }: { children: ReactNode }) {
  const ctx = useContext(HeaderSlotCtx);
  if (!ctx?.target) return null;
  return createPortal(children, ctx.target);
}

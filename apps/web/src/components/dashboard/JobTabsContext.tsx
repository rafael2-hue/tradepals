"use client";

import { createContext, useContext, useState } from "react";

/**
 * Shared active-tab state for the Job detail record (WEB-441). The provider wraps the
 * whole record region so any client island inside a tab panel can move the record to
 * another tab (e.g. an overlay's "Edit quote" jumping to the Quote tab) instead of
 * navigating away. <JobTabs> falls back to its own local state outside a provider.
 *
 * WEB-446 — Notes joins the row as its own tab: the right-hand rail that used to hold
 * it is gone, so the Job detail is one centre column of tabs.
 */
// Six tabs (founder, 9 Oct 2026 — simplicity first): Parts left with its placeholder
// data, and Activity now sits under Notes as "History".
export const JOB_TABS = ["Overview", "Quote", "Invoice", "Certificate", "Photos", "Notes"] as const;
export type JobTab = (typeof JOB_TABS)[number];

type Ctx = { active: JobTab; setActive: (t: JobTab) => void };

const JobTabsCtx = createContext<Ctx | null>(null);

export function JobTabsProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<JobTab>("Overview");
  return <JobTabsCtx.Provider value={{ active, setActive }}>{children}</JobTabsCtx.Provider>;
}

export function useJobTabs(): Ctx | null {
  return useContext(JobTabsCtx);
}

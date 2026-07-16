"use client";

import { createContext, useContext, useState } from "react";

/**
 * Shared active-tab state for the Job detail record (WEB-441). <JobTabs> lives in the
 * main panel while the right-panel "Linked" section lives in <JobLinks>; both need to
 * agree on which tab is showing so a preview overlay's "Edit quote / Edit invoice"
 * action can route into the in-job inline editor (WEB-210/212) instead of navigating
 * away. The provider wraps the whole record region; <JobTabs> falls back to its own
 * local state when rendered outside a provider.
 */
export const JOB_TABS = ["Overview", "Quote", "Invoice", "Certificate", "Photos", "Activity"] as const;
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

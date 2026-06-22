"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { JobRow, JobStatus, StaffLite } from "@/lib/jobs-types";

/**
 * Shared Jobs filter/view state (WEB-113). Lives in a provider so the header's
 * Filter/View popover buttons (in the PageHeader action cluster) and the table/
 * board below stay in sync — no inline toolbar in the content. Search is gone
 * (WEB-112: the global account search is the only search).
 */
export type JobsView = "list" | "board";

type Ctx = {
  rows: JobRow[];
  staff: StaffLite[];
  isAdmin: boolean;
  canViewMoney: boolean;
  status: JobStatus | "all";
  setStatus: (s: JobStatus | "all") => void;
  unpaidOnly: boolean;
  setUnpaidOnly: (v: boolean) => void;
  staffFilter: string;
  setStaffFilter: (s: string) => void;
  view: JobsView;
  setView: (v: JobsView) => void;
  filtered: JobRow[];
  activeFilterCount: number;
};

const JobsCtx = createContext<Ctx | null>(null);

export function useJobsFilter() {
  const c = useContext(JobsCtx);
  if (!c) throw new Error("useJobsFilter must be used inside <JobsFilterProvider>");
  return c;
}

export function JobsFilterProvider({
  rows,
  staff,
  isAdmin,
  canViewMoney,
  initialStatus = "all",
  initialAssignee = "all",
  children,
}: {
  rows: JobRow[];
  staff: StaffLite[];
  isAdmin: boolean;
  canViewMoney: boolean;
  initialStatus?: JobStatus | "all";
  initialAssignee?: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<JobStatus | "all">(initialStatus);
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [staffFilter, setStaffFilter] = useState(initialAssignee);
  const [view, setView] = useState<JobsView>("list");

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (status !== "all" && r.status !== status) return false;
        if (unpaidOnly && r.paid) return false;
        if (staffFilter === "unassigned" && r.assignedTo) return false;
        if (staffFilter !== "all" && staffFilter !== "unassigned" && r.assignedTo !== staffFilter) return false;
        return true;
      }),
    [rows, status, unpaidOnly, staffFilter],
  );

  const activeFilterCount =
    (status !== "all" ? 1 : 0) + (unpaidOnly ? 1 : 0) + (staffFilter !== "all" ? 1 : 0);

  return (
    <JobsCtx.Provider
      value={{
        rows,
        staff,
        isAdmin,
        canViewMoney,
        status,
        setStatus,
        unpaidOnly,
        setUnpaidOnly,
        staffFilter,
        setStaffFilter,
        view,
        setView,
        filtered,
        activeFilterCount,
      }}
    >
      {children}
    </JobsCtx.Provider>
  );
}

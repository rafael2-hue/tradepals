/** Client-safe reporting types (WEB-34). */
export type MonthPoint = { label: string; revenue: number };
export type FunnelStage = { key: string; label: string; count: number };
export type StaffPerf = { id: string; name: string; completed: number; revenue: number };

export type ReportData = {
  isAdmin: boolean;
  totals: { moneyIn: number; thisMonth: number; outstanding: number; paidCount: number };
  /** Last 6 months incl. current, oldest first. */
  monthly: MonthPoint[];
  funnel: FunnelStage[];
  certs: { total: number; completed: number; outstanding: number };
  /** Empty unless an admin on a multi-member account. */
  staff: StaffPerf[];
};

/** Client-safe reporting types (WEB-34, WEB-64). */
export type SeriesPoint = { label: string; revenue: number };
export type FunnelStage = { key: string; label: string; count: number };
export type StaffPerf = { id: string; name: string; completed: number; revenue: number };

export type Granularity = "day" | "week" | "month";
export type RangeKey = "30d" | "3m" | "6m" | "12m";

export const RANGE_LABEL: Record<RangeKey, string> = {
  "30d": "Last 30 days",
  "3m": "Last 3 months",
  "6m": "Last 6 months",
  "12m": "Last 12 months",
};

export const GRANULARITIES: Granularity[] = ["day", "week", "month"];

export type ReportData = {
  isAdmin: boolean;
  totals: { moneyIn: number; thisMonth: number; outstanding: number; paidCount: number };
  /** Revenue bucketed over the chosen range + granularity, oldest first. */
  series: SeriesPoint[];
  range: RangeKey;
  granularity: Granularity;
  /** Mean days from invoice sent → paid, or null if no paid+sent jobs. */
  avgTimeToPaidDays: number | null;
  funnel: FunnelStage[];
  certs: { total: number; completed: number; outstanding: number };
  /** Empty unless an admin on a multi-member account. */
  staff: StaffPerf[];
};

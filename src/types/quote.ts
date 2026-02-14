export type LineItem = {
  description: string;
  estimated_hours: number;
  estimated_cost: number;
};

export type Quote = {
  customer_name: string;
  job_summary: string;
  line_items: LineItem[];
  total_estimate_low: number;
  total_estimate_high: number;
  notes: string;
  urgency: string;
  timestamp: string;
};

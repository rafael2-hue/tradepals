export type LineItem = {
  description: string;
  estimated_hours: number;
  estimated_cost: number;
};

export type SupplierSuggestion = {
  supplier: string;
  search_url: string;
  estimated_price?: number;
};

export type Material = {
  name: string;
  quantity: number;
  estimated_cost: number;
  supplier_suggestions: SupplierSuggestion[];
};

export type Quote = {
  customer_name: string;
  customer_address?: string;
  job_summary: string;
  service_category?: string;
  line_items: LineItem[];
  total_estimate_low: number;
  total_estimate_high: number;
  notes: string;
  urgency: string;
  timestamp: string;
  materials?: Material[];
  ai_description?: string;
  /** SPT-168 — the customer's own words from the "describe your work" box.
   *  Preserved verbatim so QuoteReview can show it under the price in
   *  quote marks. Only set when the quote came from a customer-side flow
   *  (CustomerVoiceQuote / customer-mode ManualQuote). */
  customer_description?: string;
};

export type PartsAllocation = Record<string, 'customer' | 'electrician'>;

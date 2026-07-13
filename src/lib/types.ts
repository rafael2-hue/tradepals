export type Electrician = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string | null;
  email: string;
  slug: string;
  logo_url: string | null;
  service_area: string | null;
  // WEB-412 — company-based account fields (all nullable; new signups populate them).
  first_name?: string | null;
  last_name?: string | null;
  company_email?: string | null;
  company_number?: string | null;
  based_city?: string | null;
  operating_city?: string | null;
};

export type LineItem = {
  description: string;
  estimated_hours: number;
  estimated_cost: number;
};

export type Material = {
  name: string;
  quantity: number;
  estimated_cost: number;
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
  urgency: 'routine' | 'soon' | 'urgent' | string;
  timestamp: string;
  materials?: Material[];
  customer_description: string;
};

export type ManualQuoteInput = {
  electrician_id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  photos: string[]; // base64-encoded JPEG strings
};

export type BookJobInput = {
  electrician_id: string;
  quote: Quote;
  customer_phone: string;
  customer_email: string;
  // SPT-377 — verified coords from the customer's picked address (Mapbox).
  customer_lat?: number | null;
  customer_lng?: number | null;
};

export type TrainingService = {
  name: string;
  price_low: number;
  price_high: number;
  duration_hours: number;
};

export type ElectricianTraining = {
  hourly_rate: number | null;
  services: TrainingService[] | null;
  custom_instructions: string | null;
  pricing_adjustment: number | null;
  service_area: string | null;
  vat_registered: boolean | null;
};

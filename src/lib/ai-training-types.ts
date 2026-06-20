/** Client-safe AI Training types (WEB-44). Mirrors the app's TrainAIScreen model. */

export const SERVICE_CATEGORIES = [
  "Consumer Units / Fuse Boards",
  "Rewiring (Full / Partial)",
  "Socket Installation",
  "Lighting Installation",
  "Fault Finding",
  "EV Charger Installation",
  "Fire Alarm / Smoke Detectors",
  "Security / CCTV",
  "Outdoor / Garden Electrics",
  "Commercial Electrical",
  "Testing & Inspection (EICR)",
  "Emergency Call Out",
] as const;

/** Same clamp as the app's pricing-adjustment slider. */
export const PRICING_ADJ_MIN = -20;
export const PRICING_ADJ_MAX = 20;

/** Structured per-service pricing the app's quote AI consumes directly
 *  (gemini-config buildPricingSection loops `services`) — WEB-63. */
export type TrainingService = {
  name: string;
  price_low: number;
  price_high: number;
  duration_hours: number;
};

export type AiTraining = {
  hourly_rate: string;
  out_of_hours_rate: string;
  weekend_rate: string;
  service_area: string;
  vat_registered: boolean;
  /** Comma-separated in the form; stored as a jsonb string[]. */
  certifications: string;
  services_offered: Record<string, boolean>;
  /** Structured per-service price ranges + durations (jsonb `services`). */
  services: TrainingService[];
  /** Freeform IF/THEN pricing rules + anything the AI should always do. */
  custom_instructions: string;
  pricing_adjustment: number;
  preferred_supplier: string;
};

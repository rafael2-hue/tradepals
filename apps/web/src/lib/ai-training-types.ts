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

/** WEB-478 — common UK electrical wholesalers offered as one-tap presets in the
 *  "Preferred wholesalers" multi-select. Free-text customs (e.g. a local branch)
 *  can be added on top. Persisted comma-joined in the existing `preferred_supplier`
 *  column (feeds future parts-ordering). */
export const WHOLESALER_PRESETS = [
  "CEF (City Electrical Factors)",
  "Screwfix",
  "Toolstation",
  "Rexel",
  "Edmundson Electrical",
  "YESSS Electrical",
  "Local wholesaler",
] as const;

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
  /** WEB-478 — comma-joined wholesaler list (reuses the existing
   *  `preferred_supplier` TEXT column; rendered as a multi-select). */
  preferred_supplier: string;
  /**
   * WEB-478 — default markup % on materials/parts, DISTINCT from the ±20%
   * pricing_adjustment nudge. Persisted to the `ai_training.default_markup_pct`
   * numeric column: `getAiTraining` reads `d.default_markup_pct` and
   * `saveAiTraining` writes it. NB: not yet exposed on the `ai_training_public`
   * view, so it does NOT reach the anon Path-B self-quote prompt yet (that read
   * goes through the view) — see the WEB-478 flag.
   */
  default_markup: string;
};

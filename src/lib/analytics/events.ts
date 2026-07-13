// Analytics event catalogue (WEB-407). Canonical event names + prop shapes for the WEB app.
//
// Web sends to the SAME PostHog project (297223) mobile prod uses and identifies by the same
// Supabase user id, so these events line up cross-surface into one funnel. Keep names EXACTLY
// as below — the ops digest (WEB-395) and retro (WEB-403) rely on them, and they must match
// the mobile catalogue where the funnel is shared.
//
// Isomorphic: constants + types only, no runtime deps — safe to import from client OR server.

export const EVENTS = {
  signup_completed: 'signup_completed',
  lead_received: 'lead_received',
  quote_created: 'quote_created',
  quote_sent: 'quote_sent',
  invoice_sent: 'invoice_sent',
  invoice_paid: 'invoice_paid',
  certificate_completed: 'certificate_completed',
  subscription_started: 'subscription_started',
} as const;

export type AnalyticsEvent = keyof typeof EVENTS;

/** Property shape per event. All optional so a partial payload never blocks a capture. */
export interface EventProps {
  signup_completed: { plan?: string; source?: string };
  lead_received: { service_category?: string; estimate_low?: number; estimate_high?: number; electrician_id?: string };
  quote_created: { job_id?: string; total?: number };
  quote_sent: { job_id?: string };
  invoice_sent: { invoice_id?: string; amount?: number };
  invoice_paid: { invoice_id?: string; amount?: number; fee?: number };
  certificate_completed: { cert_type?: string };
  subscription_started: { tier?: string; interval?: string };
}

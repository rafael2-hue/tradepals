// SPT-86 — lifecycle event for a job. One row per significant state change.
// Rendered as a Stripe-style timeline on JobDetailScreen.

export type JobEventType =
  | 'lead_created'
  | 'quote_sent'
  | 'quote_accepted'
  | 'invoice_sent'
  | 'invoice_link_clicked'
  | 'payment_started'
  | 'payment_succeeded'
  | 'payment_failed'
  | 'payout_held'
  | 'payout_sent'
  | 'referrer_payout_sent'
  | 'refund_initiated'
  | 'refund_reversed'
  | 'certificate_linked'
  | 'job_completed'
  | 'referral_claimed'
  | 'referral_sent';

export type JobEvent = {
  id: string;
  jobId: string;
  type: JobEventType;
  title: string;
  body: string | null;
  metadata: Record<string, unknown>;
  occurredAt: string; // ISO
  createdBy: string | null;
  createdAt: string; // ISO
};

// Row shape as it comes back from Supabase (snake_case).
export type JobEventRow = {
  id: string;
  job_id: string;
  type: JobEventType;
  title: string;
  body: string | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
  created_by: string | null;
  created_at: string;
};

export function jobEventFromRow(row: JobEventRow): JobEvent {
  return {
    id: row.id,
    jobId: row.job_id,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: row.metadata ?? {},
    occurredAt: row.occurred_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

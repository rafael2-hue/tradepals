import { supabase } from './supabase';
import { unwrapInvokeError } from './invoke-errors';

export type SendInvoiceResult = {
  success: boolean;
  sessionId: string;
  /** Stripe Checkout Session URL — live for ~24h after creation. Sent
   *  to the customer in email / SMS / clipboard. If a customer revisits
   *  after expiry the electrician resends from JobDetail, which mints a
   *  fresh session via `sendInvoice`. SPT-167 dropped the old
   *  `tradepals.co/pay/<id>` wrapper because the domain pointed at a
   *  GoDaddy parking site rather than the Vercel marketing app. */
  paymentUrl: string;
  /** Same Stripe URL as `paymentUrl`. Kept as a separate field for
   *  backwards-compat with callers that referenced the old wrapper /
   *  raw-URL distinction. */
  stripeCheckoutUrl: string;
  /** SPT-310 — customer-facing redirect URL that logs an
   *  `invoice_link_clicked` event before 302-ing to the Stripe URL.
   *  Send THIS in emails / SMS / shareable links, not `paymentUrl`,
   *  so every customer tap shows up on JobDetail's activity timeline. */
  redirectUrl: string;
  /** SPT-310 — opaque token component of `redirectUrl`. Persists across
   *  invoice resends so the URL stays stable per job. */
  payToken: string;
  invoiceAmount: number;
  /** Number of attempts needed to succeed (1 = first try, ≥2 = retried). */
  attempts: number;
};

/**
 * Create a Stripe Checkout Session for the invoice and return the payment URL.
 * The URL is included in the email/SMS sent to the customer.
 *
 * Retries up to 3 times with exponential backoff (0ms, 500ms, 1500ms) to
 * absorb transient network / edge-function flakiness. Total worst-case wait
 * is ~2 seconds before we give up and let the caller fall back to sending
 * the invoice without a payment link.
 */
export async function sendInvoice(
  jobId: string,
  electricianId: string,
  amountPounds: number,
  customerName?: string,
  customerEmail?: string,
  customerPhone?: string,
  jobSummary?: string,
): Promise<SendInvoiceResult> {
  const maxAttempts = 3;
  const backoffs = [0, 500, 1500]; // ms to wait BEFORE each attempt
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const wait = backoffs[attempt - 1] ?? 0;
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }

    try {
      const { data, error } = await supabase.functions.invoke('send-invoice', {
        body: {
          job_id: jobId,
          electrician_id: electricianId,
          amount: amountPounds,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          job_summary: jobSummary,
        },
      });

      if (error) {
        // SPT-75 — unwrap the real server error from context.response instead
        // of the generic "Edge Function returned a non-2xx" message.
        const detail = await unwrapInvokeError(error);
        lastError = new Error(detail || 'Failed to create invoice');
        console.warn(`[sendInvoice] Attempt ${attempt}/${maxAttempts} failed:`, detail);
        continue;
      }

      if (!data?.success) {
        lastError = new Error(data?.error || 'Invoice creation failed');
        console.warn(`[sendInvoice] Attempt ${attempt}/${maxAttempts} returned non-success:`, data?.error);
        continue;
      }

      // Success — return the result tagged with the attempt count so the
      // caller can tell whether we needed retries (useful for telemetry).
      return { ...(data as Omit<SendInvoiceResult, 'attempts'>), attempts: attempt };
    } catch (err: any) {
      lastError = err;
      console.warn(`[sendInvoice] Attempt ${attempt}/${maxAttempts} threw:`, err?.message || err);
    }
  }

  const message = lastError instanceof Error ? lastError.message : 'unknown error';
  throw new Error(`Failed to create invoice after ${maxAttempts} attempts: ${message}`);
}

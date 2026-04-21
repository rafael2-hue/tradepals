import { supabase } from './supabase';

export type SendInvoiceResult = {
  success: boolean;
  sessionId: string;
  paymentUrl: string;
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
        let detail = typeof data === 'object' && data && 'error' in data ? (data as any).error : error.message;
        try {
          const resp = (error as any)?.context?.response;
          if (resp && typeof resp.text === 'function') {
            const raw = await resp.text();
            console.warn(`[sendInvoice] server body:`, raw);
            try {
              const parsed = JSON.parse(raw);
              if (parsed?.error) detail = parsed.error;
            } catch { detail = raw || detail; }
          }
        } catch {}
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

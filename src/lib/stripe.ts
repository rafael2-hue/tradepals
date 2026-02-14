import { supabase } from './supabase';

/**
 * Calculate the deposit amount based on the electrician's training config.
 *
 * - 'fixed': deposit is a flat £ amount (capped at the quote total)
 * - 'percentage': deposit is a percentage of the low-end estimate
 *
 * Returns amount in pounds (£).
 */
export function calculateDeposit(
  quoteTotalLow: number,
  depositType: 'fixed' | 'percentage',
  depositValue: number,
): number {
  if (depositType === 'fixed') {
    return Math.min(depositValue, quoteTotalLow);
  }
  return Math.round((depositValue / 100) * quoteTotalLow);
}

/**
 * Call the Supabase Edge Function to create a Stripe PaymentIntent
 * with capture_method: 'manual' (authorise only, no charge).
 *
 * Returns the clientSecret needed for the payment sheet and the
 * paymentIntentId to store against the job.
 */
export async function createPaymentIntent(
  amountPounds: number,
  jobId: string,
  electricianId: string,
): Promise<{ clientSecret: string; paymentIntentId: string }> {
  const amountPence = Math.round(amountPounds * 100);

  const { data, error } = await supabase.functions.invoke(
    'create-payment-intent',
    {
      body: {
        amount: amountPence,
        currency: 'gbp',
        job_id: jobId,
        electrician_id: electricianId,
      },
    },
  );

  if (error) {
    throw new Error(error.message || 'Failed to create payment intent');
  }

  if (!data?.clientSecret || !data?.paymentIntentId) {
    throw new Error(data?.error || 'Invalid response from payment service');
  }

  return {
    clientSecret: data.clientSecret,
    paymentIntentId: data.paymentIntentId,
  };
}

export type CaptureResult = {
  captured: boolean;
  amountCaptured: number;
  commissionAmount: number;
  commissionRate: number;
  electricianPayout: number;
};

/**
 * Capture a previously-held deposit. This finalises the charge on the
 * customer's card. Commission is calculated server-side and deducted
 * before the electrician receives their payout.
 */
export async function capturePayment(
  paymentIntentId: string,
  jobId: string,
): Promise<CaptureResult> {
  const { data, error } = await supabase.functions.invoke('capture-payment', {
    body: {
      payment_intent_id: paymentIntentId,
      job_id: jobId,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to capture payment');
  }

  if (!data?.captured) {
    throw new Error(data?.error || 'Payment capture failed');
  }

  return data as CaptureResult;
}

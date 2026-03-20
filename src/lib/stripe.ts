import { supabase } from './supabase';

/**
 * Calculate the deposit amount based on the electrician's settings.
 */
export function calculateDeposit(
  quoteLow: number,
  depositType: string | undefined,
  depositValue: number | undefined,
): number {
  if (!depositType || !depositValue) return 75; // default £75
  if (depositType === 'percentage') {
    return Math.round(quoteLow * (depositValue / 100));
  }
  return depositValue;
}

export type PaymentIntentResult = {
  clientSecret: string;
  paymentIntentId: string;
  commissionAmount: number;
  commissionRate: number;
};

/**
 * Call the Supabase Edge Function to create a Stripe PaymentIntent.
 * The customer's card is charged immediately (no manual capture).
 *
 * Returns the clientSecret for the payment sheet, the paymentIntentId,
 * and the pre-calculated commission data to store on the job.
 */
export async function createPaymentIntent(
  amountPounds: number,
  jobId: string,
  electricianId: string,
): Promise<PaymentIntentResult> {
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
    commissionAmount: data.commissionAmount,
    commissionRate: data.commissionRate,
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
export type SendInvoiceResult = {
  success: boolean;
  paymentIntentId: string;
  clientSecret: string;
  invoiceAmount: number;
  commissionRate: number;
  commissionAmount: number;
  electricianPayout: number;
};

/**
 * Send an invoice to the customer via the send-invoice edge function.
 * Creates a Stripe payment link, updates the job, and sends push notification.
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
    throw new Error(error.message || 'Failed to send invoice');
  }

  if (!data?.success) {
    throw new Error(data?.error || 'Invoice sending failed');
  }

  return data as SendInvoiceResult;
}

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

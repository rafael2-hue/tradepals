import { supabase } from './supabase';

export type SendInvoiceResult = {
  success: boolean;
  sessionId: string;
  paymentUrl: string;
  invoiceAmount: number;
};

/**
 * Create a Stripe Checkout Session for the invoice and return the payment URL.
 * The URL is included in the email/SMS sent to the customer.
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
    const detail = typeof data === 'object' && data?.error ? data.error : error.message;
    throw new Error(detail || 'Failed to create invoice');
  }

  if (!data?.success) {
    throw new Error(data?.error || 'Invoice creation failed');
  }

  return data as SendInvoiceResult;
}

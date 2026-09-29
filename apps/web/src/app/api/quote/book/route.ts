import { NextRequest, NextResponse } from 'next/server';
import { callRpc, callEdgeFn } from '@/lib/supabase';
import { trackServer } from '@/lib/analytics/server';
import type { BookJobInput } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function uuid(): string {
  // Native randomUUID in Node 18+
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // Defensive fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function POST(req: NextRequest) {
  let input: BookJobInput;
  try {
    input = (await req.json()) as BookJobInput;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  if (!input.electrician_id || !input.quote) {
    return NextResponse.json(
      { error: 'electrician_id and quote are required' },
      { status: 400 },
    );
  }

  const jobId = uuid();
  const nowIso = new Date().toISOString();

  // Mirror the mobile saveJob() RPC payload — same shape, same RPC.
  const rpcRes = await callRpc<unknown>('create_guest_job', {
    p_id: jobId,
    p_electrician_id: input.electrician_id,
    p_customer_name: input.quote.customer_name || null,
    p_customer_phone: input.customer_phone || null,
    p_customer_email: input.customer_email || null,
    p_source: 'manual',
    p_quote: input.quote,
    p_equipment: [],
    p_conversation: [
      {
        id: 'manual-1',
        role: 'system',
        text: `Manual quote request from ${input.quote.customer_name || 'Customer'}: ${input.quote.customer_description}`,
        timestamp: Date.now(),
      },
    ],
    p_payment_status: 'requested',
    p_amount_held: null,
    p_urgency: input.quote.urgency || null,
    p_created_at: nowIso,
    p_completed_at: null,
  });

  if (!rpcRes.ok) {
    return NextResponse.json(
      { error: 'Could not save your booking. Please try again.', detail: rpcRes.error },
      { status: 500 },
    );
  }

  // SPT-377 — persist the verified coords (mirrors mobile saveJob →
  // set_job_coords) so the referral email can render a map of the job location.
  if (typeof input.customer_lat === 'number' && typeof input.customer_lng === 'number') {
    const coordRes = await callRpc('set_job_coords', {
      p_job_id: jobId,
      p_lat: input.customer_lat,
      p_lng: input.customer_lng,
    });
    if (!coordRes.ok) {
      console.warn('[book] set_job_coords failed:', coordRes.error);
    }
  }

  // Fire-and-forget push so a missing token doesn't block the booking.
  const summary = (input.quote.job_summary || 'a job').slice(0, 60);
  const customerName = input.quote.customer_name || 'A customer';
  callEdgeFn('send-push-notification', {
    electrician_id: input.electrician_id,
    title: 'Job Booking Request',
    body: `${customerName} wants to book: ${summary}`,
    data: { jobId },
  }).catch(() => {
    /* push failure is non-fatal */
  });

  // WEB-407 — analytics: a Path-B lead (anonymous customer self-quote) was received. No user
  // session here, so distinctId is a per-lead id; the receiving business rides as a property.
  await trackServer(input.customer_email || `lead_${jobId}`, "lead_received", {
    service_category: input.quote.service_category,
    estimate_low: input.quote.total_estimate_low,
    estimate_high: input.quote.total_estimate_high,
    electrician_id: input.electrician_id,
  });

  return NextResponse.json({ jobId });
}

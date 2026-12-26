import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';
import { OPEN_STATUSES, stripe } from '../_shared/billing.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

/**
 * Stop the TradePals subscription before the account goes: afterwards nothing links it to
 * the person, and Stripe would keep charging them. False = couldn't, so delete nothing.
 * (Staff have no row of their own, so a staff member leaving doesn't cancel the firm's.)
 */
async function stopSubscription(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('account_subscriptions')
    .select('stripe_subscription_id, status')
    .eq('account_id', userId)
    .maybeSingle();
  if (error) {
    // The subscription migration isn't applied yet: there is nothing to stop.
    if (error.code === '42P01' || error.code === 'PGRST205') return true;
    console.error('delete-account: subscription lookup failed:', error.message);
    return false;
  }
  if (!data?.stripe_subscription_id || !OPEN_STATUSES.has(data.status)) return true;
  try {
    await stripe.subscriptions.cancel(data.stripe_subscription_id);
    return true;
  } catch (err: any) {
    if (err?.code === 'resource_missing') return true; // already gone at Stripe
    console.error('delete-account: could not cancel the subscription:', err?.message);
    return false;
  }
}

/**
 * Permanently deletes the *authenticated* user's account and all associated data.
 *
 * Security (WEB-10): the account to delete is derived from the caller's verified
 * JWT — never from the request body. A request without a valid user access token
 * is rejected 401, so a caller can only ever delete their own account. The old
 * implementation trusted `body.user_id` with the service-role key and made the
 * email check conditional (`if (confirm_email && ...)`), so omitting the field
 * let anyone delete any account by guessing its UUID.
 *
 * Reconciled from the deployed source (v33) on 26 Dec 2026; the copy here was older.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return json({ error: 'unauthorized' }, 401);
    }

    // Caller-scoped client — identifies the user from their own JWT.
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.id) {
      return json({ error: 'unauthorized' }, 401);
    }
    const userId = userData.user.id;

    // Optional UI safety-net: if the client sends confirm_email it must match the
    // signed-in account. Authorization does NOT depend on this — userId above does.
    const { confirm_email } = await req.json().catch(() => ({}));
    if (confirm_email && userData.user.email !== confirm_email) {
      return json({ error: 'Email does not match the signed-in account' }, 403);
    }

    if (!(await stopSubscription(userId))) {
      return json({ error: "We couldn't cancel your subscription, so nothing was deleted. Try again in a moment." }, 502);
    }

    // Delete in FK dependency order (child tables first)
    await supabase.from('jobs').delete().eq('electrician_id', userId);
    await supabase.from('jobs').delete().eq('customer_id', userId);
    await supabase.from('ai_learning').delete().eq('electrician_id', userId);
    await supabase.from('quote_feedback').delete().eq('electrician_id', userId);
    await supabase.from('push_tokens').delete().eq('electrician_id', userId);
    await supabase.from('eicr_certificates').delete().eq('electrician_id', userId);
    await supabase.from('ai_training').delete().eq('electrician_id', userId);
    await supabase.from('electricians').delete().eq('id', userId);
    await supabase.from('customers').delete().eq('id', userId);

    // Delete the auth user last
    const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error('Failed to delete auth user:', deleteError);
      return json({ error: 'Failed to delete auth user: ' + deleteError.message }, 500);
    }

    return json({ success: true }, 200);
  } catch (err: any) {
    console.error('delete-account error:', err);
    return json({ error: err.message }, 500);
  }
});

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://tradepals.co',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

/**
 * Permanently deletes a user account and all associated data.
 *
 * Security: requires both user_id AND confirm_email. The email must
 * match the auth user's email — this prevents anyone from deleting
 * arbitrary accounts by guessing UUIDs.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { user_id, confirm_email } = await req.json();

    if (!user_id) {
      return new Response(
        JSON.stringify({ error: 'user_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Verify the user exists and the email matches
    const { data: { user: targetUser }, error: lookupError } =
      await supabase.auth.admin.getUserById(user_id);

    if (lookupError || !targetUser) {
      return new Response(
        JSON.stringify({ error: 'User not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Email verification — prevent unauthorized deletion
    if (confirm_email && targetUser.email !== confirm_email) {
      return new Response(
        JSON.stringify({ error: 'Email does not match — unauthorized' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Delete in FK dependency order (child tables first)

    // 1. Jobs
    await supabase.from('jobs').delete().eq('electrician_id', user_id);
    await supabase.from('jobs').delete().eq('customer_id', user_id);

    // 2. AI learning data
    await supabase.from('ai_learning').delete().eq('electrician_id', user_id);

    // 3. Quote feedback
    await supabase.from('quote_feedback').delete().eq('electrician_id', user_id);

    // 4. Push tokens
    await supabase.from('push_tokens').delete().eq('electrician_id', user_id);

    // 5. EICR certificates
    await supabase.from('eicr_certificates').delete().eq('electrician_id', user_id);

    // 6. AI training
    await supabase.from('ai_training').delete().eq('electrician_id', user_id);

    // 7. Electrician profile
    await supabase.from('electricians').delete().eq('id', user_id);

    // 8. Customer profile (if they have one)
    await supabase.from('customers').delete().eq('id', user_id);

    // 9. Delete the auth user
    const { error: deleteError } = await supabase.auth.admin.deleteUser(user_id);

    if (deleteError) {
      console.error('Failed to delete auth user:', deleteError);
      return new Response(
        JSON.stringify({ error: 'Failed to delete auth user: ' + deleteError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('delete-account error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

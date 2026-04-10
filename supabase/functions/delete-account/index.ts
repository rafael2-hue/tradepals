import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

/**
 * Permanently deletes a user account and all associated data.
 * Deletes in FK dependency order, then removes the auth user.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { user_id } = await req.json();

    if (!user_id) {
      return new Response(
        JSON.stringify({ error: 'user_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Verify the caller is deleting their own account
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: caller }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !caller || caller.id !== user_id) {
      return new Response(
        JSON.stringify({ error: 'You can only delete your own account' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Delete in FK dependency order (child tables first)

    // 1. Jobs (references electricians or customers)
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

    // 6. Messages
    await supabase.from('messages').delete().eq('electrician_id', user_id);

    // 7. AI training
    await supabase.from('ai_training').delete().eq('electrician_id', user_id);

    // 8. Electrician profile
    await supabase.from('electricians').delete().eq('id', user_id);

    // 9. Customer profile (if they have one)
    await supabase.from('customers').delete().eq('id', user_id);

    // 10. Delete the auth user
    const { error: deleteError } = await supabase.auth.admin.deleteUser(user_id);

    if (deleteError) {
      console.error('Failed to delete auth user:', deleteError);
      return new Response(
        JSON.stringify({ error: 'Failed to delete auth user' }),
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

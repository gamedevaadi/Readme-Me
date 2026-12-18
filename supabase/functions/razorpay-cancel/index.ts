import { createClient } from 'npm:@supabase/supabase-js@2';
import { fail, handleOptions, json } from '../_shared/http.ts';
import { razorpayCredentials, razorpayRequest } from '../_shared/razorpay.ts';

Deno.serve(async (request) => {
  const options = handleOptions(request);
  if (options) return options;
  if (request.method !== 'POST') return fail('Method not allowed', 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authHeader = request.headers.get('Authorization');
  if (!supabaseUrl || !serviceRoleKey) return fail('Server configuration is incomplete.', 500);
  if (!authHeader?.startsWith('Bearer ')) return fail('Sign in again to continue.', 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await admin.auth.getUser(
    authHeader.replace(/^Bearer\s+/i, ''),
  );
  if (userError || !userData.user) return fail('Your session has expired. Sign in again.', 401);

  const { data: entitlement } = await admin
    .from('portfolio_entitlements')
    .select('*')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (!entitlement) return fail('There is no active plan to cancel.', 404);

  if (entitlement.provider_subscription_id) {
    const credentials = razorpayCredentials();
    if (!credentials) return fail('Razorpay is not configured in this deployment yet.', 503);
    const cancellation = await razorpayRequest(
      `/subscriptions/${encodeURIComponent(entitlement.provider_subscription_id)}/cancel`,
      credentials,
      { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 1 }) },
    );
    if (!cancellation.ok) {
      return fail('Razorpay could not cancel this subscription. Please try again.', 502);
    }
  }

  const { data: updated, error: updateError } = await admin
    .from('portfolio_entitlements')
    .update({ cancel_at_period_end: true })
    .eq('user_id', userData.user.id)
    .select('*')
    .single();
  if (updateError) return fail('We could not update your plan. Please try again.', 500);

  return json({ ok: true, entitlement: updated });
});

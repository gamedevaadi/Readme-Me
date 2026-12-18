import { createClient } from 'npm:@supabase/supabase-js@2';
import { fail, handleOptions, json } from '../_shared/http.ts';
import { getPlan } from '../_shared/plans.ts';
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
  const user = userData.user;

  const credentials = razorpayCredentials();
  if (!credentials) {
    return fail(
      'Razorpay is not configured in this deployment yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the Edge Function secrets.',
      503,
    );
  }

  const body = (await request.json().catch(() => ({}))) as { planId?: string };
  const plan = getPlan(body.planId);
  if (!plan) return fail('That plan does not exist.', 400);

  // A small server-side rate limit stops order spam from a signed-in account.
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await admin
    .from('payment_orders')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', tenMinutesAgo);
  if ((count ?? 0) >= 5) {
    return fail('Too many payment attempts. Wait a few minutes and try again.', 429);
  }

  const receipt = `premium_${user.id.replace(/-/g, '').slice(0, 10)}_${Date.now().toString(36)}`.slice(
    0,
    40,
  );
  const order = await razorpayRequest('/orders', credentials, {
    method: 'POST',
    body: JSON.stringify({
      amount: plan.amount,
      currency: plan.currency,
      receipt,
      notes: { user_id: user.id, plan_id: plan.id },
    }),
  });

  if (!order.ok) {
    return fail('Razorpay could not start this payment. Please try again.', 502);
  }

  const orderId = typeof order.body.id === 'string' ? order.body.id : '';
  if (!orderId) return fail('Razorpay returned an unexpected response.', 502);

  const { error: insertError } = await admin.from('payment_orders').insert({
    user_id: user.id,
    provider: 'razorpay',
    provider_order_id: orderId,
    plan_id: plan.id,
    amount: plan.amount,
    currency: plan.currency,
    receipt,
    status: 'created',
    notes: { plan_id: plan.id },
  });
  if (insertError) return fail('We could not record this payment attempt. Please try again.', 500);

  return json({
    keyId: credentials.keyId,
    orderId,
    amount: plan.amount,
    currency: plan.currency,
    plan: {
      id: plan.id,
      name: plan.name,
      description: plan.description,
      durationDays: plan.durationDays,
    },
    prefill: {
      name: user.user_metadata?.full_name ?? '',
      email: user.email ?? '',
    },
  });
});

import { createClient } from 'npm:@supabase/supabase-js@2';
import { completeOrder } from '../_shared/billing.ts';
import { fail, handleOptions, json } from '../_shared/http.ts';
import { getPlan } from '../_shared/plans.ts';
import { razorpayCredentials, razorpayRequest } from '../_shared/razorpay.ts';
import { hmacSha256Hex, secureCompare } from '../_shared/security.ts';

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

  const credentials = razorpayCredentials();
  if (!credentials) return fail('Razorpay is not configured in this deployment yet.', 503);

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id : '';
  const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id : '';
  const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature : '';
  if (!orderId || !paymentId || !signature) {
    return fail('The payment response was incomplete.', 400);
  }

  const { data: order, error: orderError } = await admin
    .from('payment_orders')
    .select('*')
    .eq('provider_order_id', orderId)
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (orderError) return fail('We could not read that payment.', 500);
  if (!order) return fail('That payment attempt was not found.', 404);

  const expected = await hmacSha256Hex(
    credentials.keySecret,
    `${orderId}|${paymentId}`,
  );
  if (!secureCompare(expected, signature)) {
    return fail('The payment signature is not valid.', 400);
  }

  const payment = await razorpayRequest(
    `/payments/${encodeURIComponent(paymentId)}`,
    credentials,
  );
  if (!payment.ok) return fail('Razorpay could not confirm that payment.', 502);

  const entity = payment.body as Record<string, unknown>;
  if (entity.order_id !== orderId) return fail('That payment belongs to a different order.', 400);
  if (entity.status !== 'captured') {
    return fail('The payment has not been captured yet. No access was granted.', 409);
  }
  if (Number(entity.amount) !== Number(order.amount) || entity.currency !== order.currency) {
    return fail('The payment amount does not match this plan.', 400);
  }

  const plan = getPlan(order.plan_id);
  if (!plan) return fail('That plan no longer exists.', 409);

  try {
    const entitlement = await completeOrder(admin, order.id, paymentId, plan.durationDays);
    return json({ ok: true, entitlement });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : 'We could not activate your access.',
      500,
    );
  }
});

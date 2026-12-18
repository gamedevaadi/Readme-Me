import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  applySubscriptionEntitlement,
  completeOrder,
  markOrderFailed,
} from '../_shared/billing.ts';
import { fail, json } from '../_shared/http.ts';
import { getPlan } from '../_shared/plans.ts';
import { razorpayWebhookSecret } from '../_shared/razorpay.ts';
import { hmacSha256Hex, secureCompare } from '../_shared/security.ts';

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function entity(payload: JsonRecord, group: string): JsonRecord {
  const groups = record(payload.payload);
  return record(record(groups[group]).entity);
}

function unixToIso(value: unknown): string | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Date(value * 1000).toISOString()
    : null;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return fail('Method not allowed', 405);

  const secret = razorpayWebhookSecret();
  if (!secret) return fail('The Razorpay webhook secret is not configured.', 503);

  const raw = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const expected = await hmacSha256Hex(secret, raw);
  if (!signature || !secureCompare(expected, signature)) {
    return fail('Invalid webhook signature.', 400);
  }

  let payload: JsonRecord;
  try {
    payload = JSON.parse(raw) as JsonRecord;
  } catch {
    return fail('Invalid webhook payload.', 400);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return fail('Server configuration is incomplete.', 500);
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const eventType = typeof payload.event === 'string' ? payload.event : 'unknown';
  const eventId =
    request.headers.get('x-razorpay-event-id') || (await hmacSha256Hex(secret, raw)).slice(0, 48);

  const { data: inserted, error: insertError } = await admin
    .from('payment_events')
    .insert({
      provider: 'razorpay',
      provider_event_id: eventId,
      event_type: eventType,
      payload,
    })
    .select('*')
    .single();

  let eventRow = inserted;
  if (insertError) {
    if (insertError.code !== '23505') return fail('Could not record the webhook.', 500);
    const { data: existing } = await admin
      .from('payment_events')
      .select('*')
      .eq('provider_event_id', eventId)
      .maybeSingle();
    eventRow = existing;
  }
  if (!eventRow) return fail('Could not read the webhook event.', 500);
  if (eventRow.processed_at) return json({ ok: true, duplicate: true });

  try {
    const payment = entity(payload, 'payment');
    const order = entity(payload, 'order');
    const subscription = entity(payload, 'subscription');

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const orderId =
        (typeof payment.order_id === 'string' ? payment.order_id : '') ||
        (typeof order.id === 'string' ? order.id : '');
      const paymentId = typeof payment.id === 'string' ? payment.id : null;
      if (orderId) {
        const { data: localOrder } = await admin
          .from('payment_orders')
          .select('*')
          .eq('provider_order_id', orderId)
          .maybeSingle();
        if (localOrder) {
          const amountMatches =
            payment.amount === undefined || Number(payment.amount) === Number(localOrder.amount);
          const currencyMatches =
            payment.currency === undefined || payment.currency === localOrder.currency;
          if (amountMatches && currencyMatches) {
            const plan = getPlan(localOrder.plan_id);
            if (plan) await completeOrder(admin, localOrder.id, paymentId, plan.durationDays);
          }
        }
      }
    } else if (eventType === 'payment.failed') {
      const orderId = typeof payment.order_id === 'string' ? payment.order_id : '';
      const paymentId = typeof payment.id === 'string' ? payment.id : null;
      if (orderId) await markOrderFailed(admin, orderId, paymentId);
      if (typeof payment.subscription_id === 'string') {
        const failedUserId = await userIdForSubscription(admin, payment.subscription_id);
        if (failedUserId) {
          await applySubscriptionEntitlement(admin, {
            userId: failedUserId,
            subscriptionId: payment.subscription_id,
            status: 'past_due',
          });
        }
      }
    } else if (eventType.startsWith('subscription.')) {
      const subscriptionId = typeof subscription.id === 'string' ? subscription.id : '';
      if (subscriptionId) {
        const userId = await userIdForSubscription(admin, subscriptionId, subscription);
        if (userId) {
          const currentEnd =
            unixToIso(subscription.current_end) ?? unixToIso(subscription.charge_end);
          const notes = record(subscription.notes);
          const planId = typeof notes.plan_id === 'string' ? notes.plan_id : 'premium';
          if (eventType === 'subscription.cancelled') {
            const future = currentEnd ? new Date(currentEnd).getTime() > Date.now() : false;
            await applySubscriptionEntitlement(admin, {
              userId,
              subscriptionId,
              status: future ? 'active' : 'canceled',
              currentPeriodEnd: currentEnd,
              planId,
              cancelAtPeriodEnd: true,
            });
          } else if (
            eventType === 'subscription.activated' ||
            eventType === 'subscription.charged' ||
            eventType === 'subscription.resumed'
          ) {
            await applySubscriptionEntitlement(admin, {
              userId,
              subscriptionId,
              status: 'active',
              currentPeriodEnd: currentEnd,
              planId,
              cancelAtPeriodEnd: false,
            });
          } else if (eventType === 'subscription.halted' || eventType === 'subscription.paused') {
            await applySubscriptionEntitlement(admin, {
              userId,
              subscriptionId,
              status: 'past_due',
              currentPeriodEnd: currentEnd,
              planId,
            });
          } else if (
            eventType === 'subscription.completed' ||
            eventType === 'subscription.expired'
          ) {
            await applySubscriptionEntitlement(admin, {
              userId,
              subscriptionId,
              status: 'canceled',
              currentPeriodEnd: currentEnd,
              planId,
            });
          }
        }
      }
    }

    await admin
      .from('payment_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('id', eventRow.id as string);
    return json({ ok: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Webhook processing failed.', 500);
  }
});

async function userIdForSubscription(
  admin: ReturnType<typeof createClient>,
  subscriptionId: string,
  subscription?: JsonRecord,
): Promise<string | null> {
  const notes = record(subscription?.notes);
  if (typeof notes.user_id === 'string') return notes.user_id;

  const { data } = await admin
    .from('payment_orders')
    .select('user_id')
    .eq('provider_subscription_id', subscriptionId)
    .limit(1)
    .maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
}

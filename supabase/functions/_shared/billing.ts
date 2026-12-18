import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** Atomically marks an order paid and grants the plan duration once. */
export async function completeOrder(
  admin: SupabaseClient,
  orderId: string,
  paymentId: string | null,
  durationDays: number,
) {
  const { data, error } = await admin.rpc('complete_payment_order', {
    p_order_id: orderId,
    p_payment_id: paymentId,
    p_days: durationDays,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function markOrderFailed(
  admin: SupabaseClient,
  providerOrderId: string,
  paymentId: string | null,
) {
  const { error } = await admin
    .from('payment_orders')
    .update({
      status: 'failed',
      provider_payment_id: paymentId,
    })
    .eq('provider_order_id', providerOrderId)
    .neq('status', 'paid');
  if (error) throw new Error(error.message);
}

export interface SubscriptionEntitlement {
  userId: string;
  subscriptionId: string;
  status: 'active' | 'past_due' | 'canceled' | 'inactive';
  currentPeriodEnd?: string | null;
  planId?: string | null;
  cancelAtPeriodEnd?: boolean;
}

export async function applySubscriptionEntitlement(
  admin: SupabaseClient,
  input: SubscriptionEntitlement,
) {
  const payload: Record<string, unknown> = {
    user_id: input.userId,
    status: input.status,
    plan: input.planId ?? 'premium',
    provider: 'razorpay',
    provider_subscription_id: input.subscriptionId,
    cancel_at_period_end: input.cancelAtPeriodEnd ?? false,
  };
  if (input.currentPeriodEnd) payload.current_period_end = input.currentPeriodEnd;
  if (input.status === 'active') payload.last_payment_at = new Date().toISOString();

  const { error } = await admin
    .from('portfolio_entitlements')
    .upsert(payload, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

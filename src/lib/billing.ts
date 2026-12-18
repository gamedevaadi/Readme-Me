import type { PaymentOrderRow, PortfolioEntitlementRow } from './database.types';
import { supabase } from './supabase';

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailure {
  error?: { description?: string; reason?: string };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailure) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

interface CreateOrderResponse {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  plan: { id: string; name: string; description: string; durationDays: number };
  prefill: { name: string; email: string };
}

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Checkout is unavailable.'));
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Could not load Razorpay.')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Razorpay. Check your connection.'));
    document.head.appendChild(script);
  });
}

async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message || 'The billing service is unavailable.';
    const context = (error as { context?: Response }).context;
    if (context) {
      try {
        const payload = (await context.clone().json()) as { error?: string };
        if (payload?.error) message = payload.error;
      } catch {
        // Keep the original message when the function returned no JSON.
      }
    }
    throw new Error(message);
  }
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data as T;
}

/**
 * Opens Razorpay Checkout and resolves only after the server has verified the
 * signature and captured payment. The client never grants access itself.
 */
export async function startPremiumCheckout(planId: string): Promise<PortfolioEntitlementRow> {
  const order = await invokeFunction<CreateOrderResponse>('razorpay-create-order', { planId });
  await loadRazorpayCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Razorpay Checkout did not load.');

  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'Career Profile',
      description: order.plan.name,
      order_id: order.orderId,
      prefill: order.prefill,
      theme: { color: '#56634d' },
      handler: async (response: RazorpaySuccess) => {
        try {
          const result = await invokeFunction<{ entitlement: PortfolioEntitlementRow }>(
            'razorpay-verify-payment',
            { ...response },
          );
          resolve(result.entitlement);
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment was closed before it completed.')),
      },
    });

    checkout.on('payment.failed', (response) => {
      reject(
        new Error(
          response.error?.description ??
            response.error?.reason ??
            'The payment failed. You were not charged for premium access.',
        ),
      );
    });
    checkout.open();
  });
}

export async function cancelPremiumPlan(): Promise<PortfolioEntitlementRow> {
  const result = await invokeFunction<{ entitlement: PortfolioEntitlementRow }>(
    'razorpay-cancel',
    {},
  );
  return result.entitlement;
}

export async function listPaymentOrders(userId: string): Promise<PaymentOrderRow[]> {
  const { data, error } = await supabase
    .from('payment_orders')
    .select(
      'id, user_id, provider, provider_order_id, provider_payment_id, provider_subscription_id, plan_id, amount, currency, status, receipt, notes, paid_at, created_at, updated_at',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error("We couldn't load your payment history.");
  return (data ?? []) as PaymentOrderRow[];
}

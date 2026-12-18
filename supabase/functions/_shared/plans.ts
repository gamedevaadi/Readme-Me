export interface PremiumPlan {
  id: string;
  name: string;
  description: string;
  amount: number; // paise
  currency: string;
  durationDays: number;
}

/** Server-side source of truth for prices. Keep the display copy in sync. */
export const PREMIUM_PLANS: Record<string, PremiumPlan> = {
  'premium-monthly': {
    id: 'premium-monthly',
    name: 'Premium portfolio',
    description: 'Portfolio generation, publishing, premium themes and advanced customization.',
    amount: 49900,
    currency: 'INR',
    durationDays: 30,
  },
};

export function getPlan(id: string | undefined): PremiumPlan | null {
  if (!id) return PREMIUM_PLANS['premium-monthly'];
  return PREMIUM_PLANS[id] ?? null;
}

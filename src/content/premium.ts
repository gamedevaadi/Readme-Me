export const PREMIUM_PLAN = {
  id: 'premium-monthly',
  name: 'Premium portfolio',
  priceLabel: '₹499',
  cadence: 'per month',
  description:
    'Portfolio generation, publishing, premium themes and advanced customization. Cancel renewal at any time; access runs to the end of the paid period.',
} as const;

export const FREE_FEATURES = [
  'AI career interview',
  'GitHub import',
  'LinkedIn document import',
  'Resume creation and editing',
  'PDF download',
  'All five base resume templates',
] as const;

export const PREMIUM_FEATURES = [
  'Portfolio generation',
  'Portfolio publishing at a public URL',
  'All three portfolio themes',
  'Advanced portfolio customization',
  'Project highlighting and public-detail controls',
] as const;

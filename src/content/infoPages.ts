export const SITE_TITLE = 'Career Profile — Build a resume through conversation';

export type InfoPageKind = 'privacy' | 'terms' | 'contact' | 'not-found';

export interface InfoAction {
  label: string;
  to: string;
  variant: 'primary' | 'secondary';
}

export interface InfoPageContent {
  eyebrow: string;
  title: string;
  accent: string;
  body: readonly string[];
  actions: readonly InfoAction[];
  asideTitle?: string;
  asideItems?: readonly string[];
}

export const INFO_PAGES: Record<InfoPageKind, InfoPageContent> = {
  privacy: {
    eyebrow: 'Legal — placeholder',
    title: 'Privacy policy, in',
    accent: 'preparation.',
    body: [
      'A full privacy policy will be published before accounts open. It will explain what information is collected, how it is used, where it is stored and how you can control or remove it.',
      'This page is a placeholder. It does not yet describe a live service, and no personal data is collected on this site.',
    ],
    actions: [{ label: 'Back to home', to: '/', variant: 'primary' }],
  },
  terms: {
    eyebrow: 'Legal — placeholder',
    title: 'Terms of service, in',
    accent: 'preparation.',
    body: [
      'The terms that will govern use of the platform are still being prepared. They will be published here before accounts or payments open.',
      'This page is a placeholder and does not yet contain binding terms. No accounts, payments or subscriptions are available on this site.',
    ],
    actions: [{ label: 'Back to home', to: '/', variant: 'primary' }],
  },
  contact: {
    eyebrow: 'Contact — placeholder',
    title: 'Contact details are being',
    accent: 'confirmed.',
    body: [
      'Our support email and social profiles are not final yet. They will be published here before accounts open.',
      'The placeholders below show where those channels will appear. None of them are monitored yet.',
    ],
    actions: [{ label: 'Back to home', to: '/', variant: 'primary' }],
    asideTitle: 'Reserved channels',
    asideItems: [
      'hello@[your-domain] — email placeholder',
      'LinkedIn — link pending',
      'GitHub — link pending',
    ],
  },
  'not-found': {
    eyebrow: '404 — page not found',
    title: 'This page is not part of',
    accent: 'the story yet.',
    body: [
      'The address may have changed, or the page may not exist. Head back to the home page and carry on from there.',
    ],
    actions: [
      { label: 'Back to home', to: '/', variant: 'primary' },
      { label: 'Explore templates', to: '/#templates', variant: 'secondary' },
    ],
  },
};

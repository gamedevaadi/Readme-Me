export const SECTION_IDS = {
  product: 'product',
  process: 'how-it-works',
  templates: 'templates',
  portfolio: 'portfolio',
  pricing: 'pricing',
} as const;

export type SectionId = (typeof SECTION_IDS)[keyof typeof SECTION_IDS];

export interface NavItem {
  label: string;
  href: string;
  sectionId: SectionId;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Product', href: `/#${SECTION_IDS.product}`, sectionId: SECTION_IDS.product },
  { label: 'How it works', href: `/#${SECTION_IDS.process}`, sectionId: SECTION_IDS.process },
  { label: 'Templates', href: `/#${SECTION_IDS.templates}`, sectionId: SECTION_IDS.templates },
  { label: 'Pricing', href: `/#${SECTION_IDS.pricing}`, sectionId: SECTION_IDS.pricing },
];

export type StepArtifact = 'import' | 'interview' | 'resume';

export interface ProcessStep {
  number: string;
  title: string;
  description: string;
  artifact: StepArtifact;
}

export const PROCESS_STEPS: readonly ProcessStep[] = [
  {
    number: '01',
    title: 'Import your information',
    description:
      'Connect GitHub or upload your LinkedIn PDF export. Add anything missing by hand — you always decide what goes in.',
    artifact: 'import',
  },
  {
    number: '02',
    title: 'Answer a few questions',
    description:
      'A focused AI interview asks about the decisions, scope and outcomes behind your work, then helps you sharpen the wording.',
    artifact: 'interview',
  },
  {
    number: '03',
    title: 'Generate your professional resume',
    description:
      'Choose a template, review every line and download a clean PDF. You stay the editor of your own story.',
    artifact: 'resume',
  },
];

export type FeatureId = 'github' | 'linkedin' | 'interview' | 'resume' | 'pdf' | 'portfolio';

export interface FeatureCopy {
  eyebrow: string;
  title: string;
  description: string;
}

export const FEATURES: Record<FeatureId, FeatureCopy> = {
  github: {
    eyebrow: '01 — Import',
    title: 'GitHub profile import',
    description:
      'Bring in repositories, languages and contribution activity. We help you turn that work into projects and skills worth reading about.',
  },
  linkedin: {
    eyebrow: '02 — Import',
    title: 'LinkedIn information import',
    description:
      'Upload your LinkedIn PDF export and pull roles, dates, education and skills into your profile. No password required.',
  },
  interview: {
    eyebrow: '03 — Interview',
    title: 'AI-powered interview',
    description:
      'Focused questions draw out the context, decisions and outcomes that make your experience specific — not a blank text box.',
  },
  resume: {
    eyebrow: '04 — Generate',
    title: 'Professional resume generation',
    description:
      'Your profile becomes clear, consistent resume copy, typeset in a layout with real hierarchy. You review and edit every line.',
  },
  pdf: {
    eyebrow: '05 — Export',
    title: 'PDF export',
    description:
      'Download a typography-perfect PDF in A4 format, ready to attach to an application or bring to an interview.',
  },
  portfolio: {
    eyebrow: '06 — Premium',
    title: 'Personal portfolio website',
    description:
      'Turn your completed profile into a personal portfolio site — your experience and projects, arranged for the screen.',
  },
};

export type TemplateId = 'ledger' | 'column' | 'editorial' | 'grid' | 'monograph';

export interface Template {
  id: TemplateId;
  index: string;
  name: string;
  tagline: string;
  description: string;
  bestFor: string;
}

export const TEMPLATES: readonly Template[] = [
  {
    id: 'ledger',
    index: '01',
    name: 'The Ledger',
    tagline: 'ATS-friendly · traditional',
    description:
      'A measured single-column resume with serif headings, quiet rules and room for every role to breathe. Plain reading order and no decorative layout tricks make it a steady first choice for formal applications.',
    bestFor: 'Formal applications and conservative industries',
  },
  {
    id: 'column',
    index: '02',
    name: 'The Column',
    tagline: 'Technical · structured sidebar',
    description:
      'A dark, full-height sidebar keeps contact details, skills and education close at hand while the main column gives experience and projects the floor. Built for skill-dense technical profiles.',
    bestFor: 'Engineers, developers and skill-dense profiles',
  },
  {
    id: 'editorial',
    index: '03',
    name: 'The Editorial',
    tagline: 'Contemporary · oversized serif',
    description:
      'A magazine-style opening with an oversized serif name, an offset contact block and a wide experience column. Confident without being loud.',
    bestFor: 'Creative leads and storytellers',
  },
  {
    id: 'grid',
    index: '04',
    name: 'The Grid',
    tagline: 'Modern minimal · ruled grid',
    description:
      'A crisp, modular layout that labels every section and aligns roles, dates and skills to a strict grid. Contemporary, quiet and quick to scan.',
    bestFor: 'Product, data and operations roles',
  },
  {
    id: 'monograph',
    index: '05',
    name: 'The Monograph',
    tagline: 'Academic · centred serif',
    description:
      'Wide margins, centred headings and restrained details. Lets the words do the work — ideal when your experience speaks for itself.',
    bestFor: 'Researchers, academics and senior specialists',
  },
];

export function getTemplate(id: TemplateId): Template {
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) {
    throw new Error(`Unknown template id: ${id}`);
  }
  return template;
}

/**
 * Fictional sample content used only inside clearly-labelled product previews
 * (hero resume, template gallery, portfolio mockup). It is never presented as
 * a real user's data.
 */
export interface SampleRole {
  role: string;
  company: string;
  period: string;
  location: string;
  bullets: readonly string[];
}

export interface SampleProject {
  name: string;
  meta: string;
  detail: string;
}

export interface SampleProfile {
  name: string;
  role: string;
  location: string;
  email: string;
  website: string;
  summary: string;
  skills: readonly string[];
  experience: readonly SampleRole[];
  projects: readonly SampleProject[];
  education: {
    degree: string;
    school: string;
    period: string;
  };
}

export const SAMPLE_PROFILE: SampleProfile = {
  name: 'Amara Okafor',
  role: 'Senior Product Designer',
  location: 'London, UK',
  email: 'amara@example.com',
  website: 'amara.example.com',
  summary:
    'Product designer with eight years of experience turning complex workflow tools into clear, human software. Comfortable leading research, design systems and delivery alongside engineering and product.',
  skills: [
    'Product strategy',
    'Design systems',
    'User research',
    'Interaction design',
    'Prototyping',
    'Workshop facilitation',
  ],
  experience: [
    {
      role: 'Senior Product Designer',
      company: 'Northline Studio',
      period: '2022 — Present',
      location: 'London',
      bullets: [
        'Led the redesign of a scheduling suite used by 40,000 operations staff, lifting task completion by 27%.',
        'Built a token-based design system with engineering, cutting new-screen delivery time from weeks to days.',
      ],
    },
    {
      role: 'Product Designer',
      company: 'Fieldwork Labs',
      period: '2019 — 2022',
      location: 'Remote',
      bullets: [
        'Turned research with 60+ field technicians into an offline-first mobile workflow.',
        'Partnered with product and data teams to shape the roadmap and run quarterly usability studies.',
      ],
    },
  ],
  projects: [
    {
      name: 'Ledger Design System',
      meta: 'Open source · 2023',
      detail: 'A 120-component library and documentation site adopted by four product teams.',
    },
    {
      name: 'Field Notes',
      meta: 'Side project · 2021',
      detail: 'A small research repository for capturing and tagging interview observations.',
    },
  ],
  education: {
    degree: 'BA (Hons) Graphic Design',
    school: 'Falmouth University',
    period: '2015 — 2018',
  },
};

/** All previews that show this persona carry a visible "Sample" label. */
export const SAMPLE_LABEL = 'Sample content';

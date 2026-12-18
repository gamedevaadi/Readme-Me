import type { BasicFieldKey, ListSectionKey } from '../lib/profileTypes';

export type ImportOptionId = 'github' | 'linkedin' | 'manual';

export interface ImportOption {
  id: ImportOptionId;
  title: string;
  short: string;
  description: string;
  points: readonly string[];
  cta: string;
  to: string;
}

/** The three ways to fill a career profile, shown on the overview and empty state. */
export const IMPORT_OPTIONS: readonly ImportOption[] = [
  {
    id: 'github',
    title: 'Connect GitHub',
    short: 'Public profile + repositories you choose',
    description:
      'Look up your public GitHub profile and pick which repositories to include. No GitHub sign-in or token is needed, and nothing is added automatically.',
    points: [
      'Name, bio, location, website and avatar',
      'Only repositories you tick — never all of them',
      'Repository languages stay project metadata, not skills',
    ],
    cta: 'Import from GitHub',
    to: '/dashboard/profile/import/github',
  },
  {
    id: 'linkedin',
    title: 'Import LinkedIn information',
    short: 'Profile PDF or data export ZIP',
    description:
      'Upload the PDF LinkedIn saves from your profile, or the ZIP from “Get a copy of your data”. Files are read in your browser — we never ask for your LinkedIn password or scrape your profile.',
    points: [
      'Name, headline, location, summary and profile URL',
      'Experience, education, skills and certifications',
      'Every detail is shown for you to verify before saving',
    ],
    cta: 'Import from LinkedIn',
    to: '/dashboard/profile/import/linkedin',
  },
  {
    id: 'manual',
    title: 'Enter information manually',
    short: 'Add or edit anything yourself',
    description:
      'Type in your details directly, or use it after an import to fill in anything the file did not include. Everything you add here is labelled as added manually.',
    points: [
      'Basics, experience, education, skills, certifications and projects',
      'Fill gaps the imports left blank',
      'Edits to imported items are clearly marked as your own',
    ],
    cta: 'Enter details manually',
    to: '/dashboard/profile/import/manual',
  },
];

/** Only these files are read from a LinkedIn data export ZIP. */
export const LINKEDIN_EXPORT_SUPPORTED_FILES = [
  { file: 'Profile.csv', fills: 'Name, headline, location, summary, website and profile URL' },
  { file: 'Positions.csv', fills: 'Experience' },
  { file: 'Education.csv', fills: 'Education' },
  { file: 'Skills.csv', fills: 'Skills' },
  { file: 'Certifications.csv', fills: 'Certifications' },
] as const;

export const LINKEDIN_EXPORT_HELP_STEPS = [
  'In LinkedIn, open Settings & Privacy → Data privacy → Get a copy of your data.',
  'Choose “Want something specific?” and tick Profile, Positions, Education, Skills and Certifications.',
  'Request the archive, download the ZIP LinkedIn emails you, and upload it here unchanged.',
] as const;

export const LINKEDIN_PDF_HELP_STEPS = [
  'Open your LinkedIn profile and choose More → Save to PDF.',
  'If the PDF has a password, remove it first — we can’t open protected files.',
  'Upload the PDF here and check every extracted detail before saving.',
] as const;

/** Basics a LinkedIn profile (PDF or export) can fill. */
export const LINKEDIN_IMPORT_FIELDS: readonly BasicFieldKey[] = [
  'fullName',
  'headline',
  'location',
  'bio',
  'website',
  'linkedinUrl',
];

/** Sections a LinkedIn PDF can contain. */
export const LINKEDIN_PDF_SECTIONS: readonly ListSectionKey[] = [
  'experience',
  'education',
  'skills',
  'certifications',
];

/** Sections a LinkedIn data export can contain (there is no supported projects file). */
export const LINKEDIN_EXPORT_SECTIONS: readonly ListSectionKey[] = [
  'experience',
  'education',
  'skills',
  'certifications',
];

export const SECTION_COPY: Record<
  ListSectionKey,
  { title: string; singular: string; addLabel: string; empty: string; reviewEmpty: string }
> = {
  experience: {
    title: 'Experience',
    singular: 'role',
    addLabel: 'Add role',
    empty: 'No roles yet. Add the jobs you want a resume to draw on.',
    reviewEmpty: 'This import did not include any roles you can add here. Add them in the manual editor after saving.',
  },
  education: {
    title: 'Education',
    singular: 'qualification',
    addLabel: 'Add qualification',
    empty: 'No education yet. Add degrees, courses or other qualifications.',
    reviewEmpty: 'This import did not include any education. Add it in the manual editor after saving.',
  },
  skills: {
    title: 'Skills',
    singular: 'skill',
    addLabel: 'Add skill',
    empty: 'No skills yet. Add the skills you would stand behind in an interview.',
    reviewEmpty: 'This import did not include any skills. Add them in the manual editor after saving.',
  },
  certifications: {
    title: 'Certifications',
    singular: 'certification',
    addLabel: 'Add certification',
    empty: 'No certifications yet. Add licences and certifications you hold.',
    reviewEmpty: 'This import did not include any certifications. Add them in the manual editor after saving.',
  },
  projects: {
    title: 'Projects',
    singular: 'project',
    addLabel: 'Add project',
    empty: 'No projects yet. Add pieces of work worth showing, with a link if you have one.',
    reviewEmpty: 'No repositories were selected, so no projects were added to this import.',
  },
};

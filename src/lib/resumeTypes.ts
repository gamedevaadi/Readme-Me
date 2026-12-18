/**
 * The editable resume document stored in `public.resumes.content`.
 *
 * It is deliberately a plain JSON structure: the career profile supplies the
 * facts once, and each resume can then reorder, hide or rewrite them without
 * touching the profile.
 */

export type ResumeSectionType =
  | 'summary'
  | 'education'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'achievements'
  | 'certifications'
  | 'leadership'
  | 'volunteering'
  | 'custom';

export interface ResumeContact {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface ResumeEntry {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  date: string;
  summary: string;
  bullets: string[];
  tags: string[];
  url: string;
}

export interface ResumeSection {
  id: string;
  type: ResumeSectionType;
  title: string;
  visible: boolean;
  /** Used by summary/custom sections. */
  text: string;
  entries: ResumeEntry[];
  /** Used by the skills section. */
  tags: string[];
}

export interface ResumeDocument {
  version: 1;
  contact: ResumeContact;
  sections: ResumeSection[];
}

export const RESUME_SECTION_LABELS: Record<ResumeSectionType, string> = {
  summary: 'Professional summary',
  education: 'Education',
  experience: 'Work experience',
  projects: 'Projects',
  skills: 'Skills',
  achievements: 'Achievements',
  certifications: 'Certifications',
  leadership: 'Leadership',
  volunteering: 'Volunteering',
  custom: 'Custom section',
};

/** Section types that hold entries rather than one block of text or tags. */
export const ENTRY_SECTION_TYPES: readonly ResumeSectionType[] = [
  'education',
  'experience',
  'projects',
  'achievements',
  'certifications',
  'leadership',
  'volunteering',
  'custom',
];

export function emptyResumeContact(): ResumeContact {
  return {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    linkedin: '',
    github: '',
  };
}

export function emptyResumeEntry(id: string): ResumeEntry {
  return {
    id,
    title: '',
    subtitle: '',
    location: '',
    date: '',
    summary: '',
    bullets: [],
    tags: [],
    url: '',
  };
}

export function emptyResumeSection(id: string, type: ResumeSectionType): ResumeSection {
  return {
    id,
    type,
    title: RESUME_SECTION_LABELS[type],
    visible: true,
    text: '',
    entries: [],
    tags: [],
  };
}

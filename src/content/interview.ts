import type { InterviewSection } from '../lib/interviewTypes';

export interface InterviewSectionMeta {
  id: InterviewSection;
  label: string;
  short: string;
}

/** Every topic the interview can cover, in the order used for progress. */
export const INTERVIEW_SECTION_META: Record<InterviewSection, InterviewSectionMeta> = {
  intro: { id: 'intro', label: 'Getting to know you', short: 'Intro' },
  personal: { id: 'personal', label: 'Personal information', short: 'Personal' },
  education: { id: 'education', label: 'Education', short: 'Education' },
  experience: { id: 'experience', label: 'Work experience', short: 'Experience' },
  projects: { id: 'projects', label: 'Projects', short: 'Projects' },
  skills: { id: 'skills', label: 'Technical skills', short: 'Skills' },
  achievements: { id: 'achievements', label: 'Achievements', short: 'Achievements' },
  certifications: { id: 'certifications', label: 'Certifications', short: 'Certifications' },
  leadership: { id: 'leadership', label: 'Leadership', short: 'Leadership' },
  volunteering: { id: 'volunteering', label: 'Volunteering', short: 'Volunteering' },
  additional: { id: 'additional', label: 'Additional information', short: 'Additional' },
};

/** Topics that count towards the progress bar (intro is not a topic). */
export const INTERVIEW_PROGRESS_SECTIONS: readonly InterviewSection[] = [
  'personal',
  'education',
  'experience',
  'projects',
  'skills',
  'achievements',
  'certifications',
  'leadership',
  'volunteering',
  'additional',
];

export const INTERVIEW_OPENING =
  "Let's get to know you. What are you currently studying or working on?";

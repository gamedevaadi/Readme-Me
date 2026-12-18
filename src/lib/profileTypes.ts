/**
 * Domain types for the structured career profile (Chunk 3).
 *
 * The database stores each section as a JSONB array, so these types are the
 * contract for what goes in and out. Every scalar and every item records where
 * it came from (`source`) and whether the person confirmed it (`confirmed`).
 */

import type { InterviewData } from './interviewTypes';

export type ProfileSource = 'github' | 'linkedin_pdf' | 'linkedin_export' | 'manual';

export interface FieldMeta {
  source: ProfileSource;
  confirmed: boolean;
}

export type BasicFieldKey =
  | 'fullName'
  | 'headline'
  | 'location'
  | 'bio'
  | 'website'
  | 'linkedinUrl'
  | 'githubUsername'
  | 'avatarUrl';

export type ProfileBasics = Record<BasicFieldKey, string>;

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
  source: ProfileSource;
  confirmed: boolean;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  startDate: string;
  endDate: string;
  description: string;
  source: ProfileSource;
  confirmed: boolean;
}

export interface SkillItem {
  id: string;
  name: string;
  source: ProfileSource;
  confirmed: boolean;
}

export interface CertificationItem {
  id: string;
  name: string;
  authority: string;
  issueDate: string;
  url: string;
  source: ProfileSource;
  confirmed: boolean;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  url: string;
  languages: string[];
  source: ProfileSource;
  confirmed: boolean;
}

export type ListSectionKey = 'experience' | 'education' | 'skills' | 'certifications' | 'projects';

export interface ProfileLists {
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillItem[];
  certifications: CertificationItem[];
  projects: ProjectItem[];
}

export interface SourceRecord {
  id: string;
  source: ProfileSource;
  label: string;
  detail: string | null;
  at: string;
}

export interface CareerProfile extends ProfileLists {
  basics: ProfileBasics;
  fieldSources: Partial<Record<BasicFieldKey, FieldMeta>>;
  sources: SourceRecord[];
  /** Raw interview turns, extras and missing flags from Chunk 4, when present. */
  interviewData?: InterviewData | null;
  /** Null for a profile that has not been saved yet. */
  createdAt: string | null;
  updatedAt: string | null;
}

/** Which basics and items a person chose to keep in an import review. */
export interface ImportSelection {
  fields: Partial<Record<BasicFieldKey, boolean>>;
  experience: Record<string, boolean>;
  education: Record<string, boolean>;
  skills: Record<string, boolean>;
  certifications: Record<string, boolean>;
  projects: Record<string, boolean>;
}

export type BasicErrors = Partial<Record<BasicFieldKey, string | null>>;
export type ItemErrors = Record<string, string | undefined>;

export interface ProfileErrors {
  basics: BasicErrors;
  experience: Record<string, ItemErrors>;
  education: Record<string, ItemErrors>;
  skills: Record<string, ItemErrors>;
  certifications: Record<string, ItemErrors>;
  projects: Record<string, ItemErrors>;
}

export const BASIC_FIELD_KEYS: readonly BasicFieldKey[] = [
  'fullName',
  'headline',
  'location',
  'bio',
  'website',
  'linkedinUrl',
  'githubUsername',
  'avatarUrl',
];

export const LIST_SECTION_KEYS: readonly ListSectionKey[] = [
  'experience',
  'education',
  'skills',
  'certifications',
  'projects',
];

export const BASIC_FIELD_LABELS: Record<BasicFieldKey, string> = {
  fullName: 'Full name',
  headline: 'Headline',
  location: 'Location',
  bio: 'Bio',
  website: 'Website',
  linkedinUrl: 'LinkedIn profile URL',
  githubUsername: 'GitHub username',
  avatarUrl: 'Profile photo',
};

export function emptyBasics(): ProfileBasics {
  return {
    fullName: '',
    headline: '',
    location: '',
    bio: '',
    website: '',
    linkedinUrl: '',
    githubUsername: '',
    avatarUrl: '',
  };
}

export function emptyLists(): ProfileLists {
  return { experience: [], education: [], skills: [], certifications: [], projects: [] };
}

export function emptyProfile(): CareerProfile {
  return {
    basics: emptyBasics(),
    fieldSources: {},
    ...emptyLists(),
    sources: [],
    interviewData: null,
    createdAt: null,
    updatedAt: null,
  };
}

export function emptyErrors(): ProfileErrors {
  return {
    basics: {},
    experience: {},
    education: {},
    skills: {},
    certifications: {},
    projects: {},
  };
}

export function emptySelection(): ImportSelection {
  return { fields: {}, experience: {}, education: {}, skills: {}, certifications: {}, projects: {} };
}

/** URL-friendly, unique id for list items that have not been saved yet. */
export function newProfileItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveGithubUrl(username: string): string {
  const clean = username.trim();
  return clean ? `https://github.com/${encodeURIComponent(clean)}` : '';
}

export function sourceName(source: ProfileSource): string {
  switch (source) {
    case 'github':
      return 'GitHub';
    case 'linkedin_pdf':
      return 'LinkedIn PDF';
    case 'linkedin_export':
      return 'LinkedIn export';
    case 'manual':
      return 'Manual entry';
  }
}

/** Short label used on provenance badges in the profile overview. */
export function provenanceLabel(source: ProfileSource, confirmed: boolean): string {
  if (source === 'manual') return 'Added manually';
  const origin = sourceName(source);
  return confirmed ? `From ${origin} · confirmed` : `From ${origin} · needs review`;
}

export function profileCounts(profile: CareerProfile) {
  return {
    experience: profile.experience.length,
    education: profile.education.length,
    skills: profile.skills.length,
    certifications: profile.certifications.length,
    projects: profile.projects.length,
  };
}

export function hasProfileContent(profile: CareerProfile): boolean {
  const hasBasics = BASIC_FIELD_KEYS.some(
    (key) => key !== 'avatarUrl' && profile.basics[key].trim().length > 0,
  );
  if (hasBasics) return true;
  return LIST_SECTION_KEYS.some((key) => profile[key].length > 0);
}

/** "3 roles · 8 skills · 2 projects" — only non-zero sections are mentioned. */
export function summarizeProfile(profile: CareerProfile): string {
  const c = profileCounts(profile);
  const parts: string[] = [];
  if (c.experience) parts.push(`${c.experience} ${c.experience === 1 ? 'role' : 'roles'}`);
  if (c.education) parts.push(`${c.education} ${c.education === 1 ? 'qualification' : 'qualifications'}`);
  if (c.skills) parts.push(`${c.skills} ${c.skills === 1 ? 'skill' : 'skills'}`);
  if (c.certifications) {
    parts.push(`${c.certifications} ${c.certifications === 1 ? 'certification' : 'certifications'}`);
  }
  if (c.projects) parts.push(`${c.projects} ${c.projects === 1 ? 'project' : 'projects'}`);
  return parts.join(' · ');
}

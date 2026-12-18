import type { PostgrestError } from '@supabase/supabase-js';
import type { CareerProfileRow, Json } from './database.types';
import type { InterviewData } from './interviewTypes';
import {
  emptyBasics,
  emptyLists,
  type BasicFieldKey,
  type CareerProfile,
  type FieldMeta,
  type ProfileSource,
} from './profileTypes';
import { supabase } from './supabase';

const SELECT_COLUMNS = [
  'user_id',
  'full_name',
  'headline',
  'location',
  'bio',
  'website',
  'linkedin_url',
  'github_username',
  'avatar_url',
  'field_sources',
  'experience',
  'education',
  'skills',
  'certifications',
  'projects',
  'sources',
  'interview_data',
  'created_at',
  'updated_at',
].join(',');

/** Translates PostgREST / network failures into a sentence worth showing. */
export function describeProfileError(error: unknown, fallback: string): string {
  const candidate = (error ?? {}) as Partial<PostgrestError> & { name?: string };
  const message = (candidate.message ?? '').toLowerCase();
  const code = candidate.code ?? '';

  if (
    candidate.name === 'AuthRetryableFetchError' ||
    /failed to fetch|networkerror|load failed|fetch failed/.test(message)
  ) {
    return "We couldn't reach the server. Check your connection and try again.";
  }

  if (
    message.includes('could not find the table') ||
    code === 'PGRST205' ||
    code === '42P01'
  ) {
    return "The career profile database isn't ready yet. Apply the migration in supabase/migrations and try again.";
  }

  if (code === '42501' || message.includes('row-level security') || message.includes('permission denied')) {
    return "You don't have permission to change that career profile.";
  }

  if (code === '23514' || code === '23502' || message.includes('violates check constraint')) {
    return 'Some of those profile details are not valid. Check the fields and try again.';
  }

  if (code === 'PGRST301' || message.includes('jwt') || message.includes('not authenticated')) {
    return 'Your session has expired. Sign in again to continue.';
  }

  return fallback;
}

function nullIfEmpty(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function toArray<T>(value: Json): T[] {
  return Array.isArray(value) ? (value as unknown as T[]) : [];
}

function toFieldSources(value: Json): Partial<Record<BasicFieldKey, FieldMeta>> {
  if (!isRecord(value)) return {};
  const result: Partial<Record<BasicFieldKey, FieldMeta>> = {};
  const allowedSources: ProfileSource[] = ['github', 'linkedin_pdf', 'linkedin_export', 'manual'];
  for (const [key, raw] of Object.entries(value)) {
    if (!isRecord(raw)) continue;
    const source = raw.source as ProfileSource;
    if (!allowedSources.includes(source)) continue;
    result[key as BasicFieldKey] = { source, confirmed: Boolean(raw.confirmed) };
  }
  return result;
}

function toInterviewData(value: Json): InterviewData | null {
  if (!isRecord(value)) return null;
  if (value.version !== 1 || typeof value.completedAt !== 'string' || !Array.isArray(value.turns)) {
    return null;
  }
  const extras = isRecord(value.extras) ? value.extras : {};
  return {
    version: 1,
    completedAt: value.completedAt,
    turns: value.turns as unknown as InterviewData['turns'],
    extras: {
      achievements: Array.isArray(extras.achievements)
        ? (extras.achievements as unknown as InterviewData['extras']['achievements'])
        : [],
      leadership: Array.isArray(extras.leadership)
        ? (extras.leadership as unknown as InterviewData['extras']['leadership'])
        : [],
      volunteering: Array.isArray(extras.volunteering)
        ? (extras.volunteering as unknown as InterviewData['extras']['volunteering'])
        : [],
      additionalInformation:
        typeof extras.additionalInformation === 'string' ? extras.additionalInformation : '',
    },
    missing: Array.isArray(value.missing) ? (value.missing as string[]) : [],
  };
}

/** Row → domain model. Missing/null columns become empty strings or arrays. */
export function rowToProfile(row: CareerProfileRow): CareerProfile {
  return {
    basics: {
      fullName: row.full_name ?? '',
      headline: row.headline ?? '',
      location: row.location ?? '',
      bio: row.bio ?? '',
      website: row.website ?? '',
      linkedinUrl: row.linkedin_url ?? '',
      githubUsername: row.github_username ?? '',
      avatarUrl: row.avatar_url ?? '',
    },
    fieldSources: toFieldSources(row.field_sources),
    ...emptyLists(),
    experience: toArray(row.experience),
    education: toArray(row.education),
    skills: toArray(row.skills),
    certifications: toArray(row.certifications),
    projects: toArray(row.projects),
    sources: toArray(row.sources),
    interviewData: toInterviewData(row.interview_data),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRowPayload(userId: string, profile: CareerProfile) {
  return {
    user_id: userId,
    full_name: nullIfEmpty(profile.basics.fullName),
    headline: nullIfEmpty(profile.basics.headline),
    location: nullIfEmpty(profile.basics.location),
    bio: nullIfEmpty(profile.basics.bio),
    website: nullIfEmpty(profile.basics.website),
    linkedin_url: nullIfEmpty(profile.basics.linkedinUrl),
    github_username: nullIfEmpty(profile.basics.githubUsername),
    avatar_url: nullIfEmpty(profile.basics.avatarUrl),
    field_sources: profile.fieldSources as unknown as Json,
    experience: profile.experience as unknown as Json,
    education: profile.education as unknown as Json,
    skills: profile.skills as unknown as Json,
    certifications: profile.certifications as unknown as Json,
    projects: profile.projects as unknown as Json,
    sources: profile.sources as unknown as Json,
    interview_data: (profile.interviewData ?? {}) as unknown as Json,
  };
}

/** The signed-in user's career profile, or null when they have not saved one yet. */
export async function getCareerProfile(userId: string): Promise<CareerProfile | null> {
  const { data, error } = await supabase
    .from('career_profiles')
    .select(SELECT_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(describeProfileError(error, "We couldn't load your career profile. Please try again."));
  }

  return data ? rowToProfile(data as unknown as CareerProfileRow) : null;
}

/** Creates or replaces the signed-in user's structured career profile. */
export async function saveCareerProfile(userId: string, profile: CareerProfile): Promise<CareerProfile> {
  const { data, error } = await supabase
    .from('career_profiles')
    .upsert(toRowPayload(userId, profile), { onConflict: 'user_id' })
    .select(SELECT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(
      describeProfileError(error, "We couldn't save your career profile. Please try again."),
    );
  }

  return rowToProfile(data as unknown as CareerProfileRow);
}

/** Kept for callers that only need empty basics (e.g. manual form defaults). */
export { emptyBasics };

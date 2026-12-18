import type { PostgrestError } from '@supabase/supabase-js';
import type { TemplateId } from '../content/landing';
import type { Json, ResumeRow, ResumeStatus } from './database.types';
import { supabase } from './supabase';
import { RESUME_TITLE_MAX } from './validation';

export interface ResumeDetails {
  title: string;
  targetRole: string;
  templateId: TemplateId;
}

const SELECT_COLUMNS = 'id, user_id, title, target_role, template_id, status, content, created_at, updated_at';

/** Translates PostgREST / network failures into a sentence worth showing. */
export function describeResumeError(error: unknown, fallback: string): string {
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
    return "The resume database isn't ready yet. Apply the migration in supabase/migrations and try again.";
  }

  if (code === '42501' || message.includes('row-level security') || message.includes('permission denied')) {
    return "You don't have permission to change that resume.";
  }

  if (code === '23514' || code === '23502' || message.includes('violates check constraint')) {
    return 'Some of those details are not valid. Check the fields and try again.';
  }

  if (code === 'PGRST116' || code === '22P02') {
    return 'That resume could not be found. It may have been deleted.';
  }

  if (code === 'PGRST301' || message.includes('jwt') || message.includes('not authenticated')) {
    return 'Your session has expired. Sign in again to continue.';
  }

  return fallback;
}

function toMessage(error: unknown, fallback: string): Error {
  return new Error(describeResumeError(error, fallback));
}

function toRowValues(userId: string, details: ResumeDetails) {
  return {
    user_id: userId,
    title: details.title.trim(),
    target_role: details.targetRole.trim() || null,
    template_id: details.templateId,
  };
}

function isRow(value: unknown): value is ResumeRow {
  return Boolean(value && typeof value === 'object' && 'id' in value && 'title' in value);
}

export function detailsFromRow(row: ResumeRow): ResumeDetails {
  return {
    title: row.title,
    targetRole: row.target_role ?? '',
    templateId: row.template_id,
  };
}

/** All resumes belonging to the signed-in user, newest activity first. */
export async function listResumes(userId: string): Promise<ResumeRow[]> {
  const { data, error } = await supabase
    .from('resumes')
    .select(SELECT_COLUMNS)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) {
    throw toMessage(error, "We couldn't load your resumes. Please try again.");
  }

  return (data ?? []) as ResumeRow[];
}

/** A single resume, or null when it does not exist / is not visible to this user. */
export async function getResume(userId: string, id: string): Promise<ResumeRow | null> {
  const { data, error } = await supabase
    .from('resumes')
    .select(SELECT_COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw toMessage(error, "We couldn't load that resume. Please try again.");
  }

  return isRow(data) ? data : null;
}

export async function createResume(userId: string, details: ResumeDetails): Promise<ResumeRow> {
  const { data, error } = await supabase
    .from('resumes')
    .insert({
      ...toRowValues(userId, details),
      status: 'draft',
      content: {},
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error || !isRow(data)) {
    throw toMessage(error, "We couldn't create that resume. Please try again.");
  }

  return data;
}

export async function updateResume(
  userId: string,
  id: string,
  details: ResumeDetails,
): Promise<ResumeRow> {
  const { data, error } = await supabase
    .from('resumes')
    .update(toRowValues(userId, details))
    .eq('id', id)
    .eq('user_id', userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error || !isRow(data)) {
    throw toMessage(error, "We couldn't save your changes. Please try again.");
  }

  return data;
}

/** Saves the resume details together with the generated document JSON. */
export async function saveResumeDocument(
  userId: string,
  id: string,
  details: ResumeDetails,
  content: Json,
  status: ResumeStatus,
): Promise<ResumeRow> {
  const { data, error } = await supabase
    .from('resumes')
    .update({ ...toRowValues(userId, details), content, status })
    .eq('id', id)
    .eq('user_id', userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error || !isRow(data)) {
    throw toMessage(error, "We couldn't save your resume. Please try again.");
  }

  return data;
}

export async function deleteResume(userId: string, id: string): Promise<void> {
  const { data, error } = await supabase
    .from('resumes')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id');

  if (error) {
    throw toMessage(error, "We couldn't delete that resume. Please try again.");
  }

  // RLS silently filters rows the user cannot delete; an empty result means
  // the row was already gone, which is the outcome the caller wanted.
  if (!Array.isArray(data)) {
    throw new Error("We couldn't delete that resume. Please try again.");
  }
}

/** "Senior Designer" → "Senior Designer (copy)", staying inside the DB title limit. */
export function copyTitle(title: string): string {
  const suffix = ' (copy)';
  const base = title.trim();
  if (base.length + suffix.length <= RESUME_TITLE_MAX) {
    return `${base}${suffix}`;
  }
  return `${base.slice(0, RESUME_TITLE_MAX - suffix.length).trimEnd()}${suffix}`;
}

/** Saves a new row with the same details and content as `resume`. */
export async function duplicateResume(resume: ResumeRow): Promise<ResumeRow> {
  const { data, error } = await supabase
    .from('resumes')
    .insert({
      user_id: resume.user_id,
      title: copyTitle(resume.title),
      target_role: resume.target_role,
      template_id: resume.template_id,
      status: resume.status,
      content: resume.content,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error || !isRow(data)) {
    throw toMessage(error, "We couldn't duplicate that resume. Please try again.");
  }

  return data;
}

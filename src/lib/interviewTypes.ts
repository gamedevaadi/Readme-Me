/**
 * Types for the conversational career interview (Chunk 4).
 *
 * The interview is stored as an ordered list of turns. The structured career
 * profile is derived from those turns, so the original answers are always kept
 * alongside the normalised result and an edited answer can be replayed.
 */

export type InterviewSection =
  | 'intro'
  | 'personal'
  | 'education'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'achievements'
  | 'certifications'
  | 'leadership'
  | 'volunteering'
  | 'additional';

export type InterviewQuestionKind =
  | 'current_focus'
  | 'focus_clarify'
  | 'education_school'
  | 'education_degree'
  | 'education_dates'
  | 'education_more'
  | 'experience_title'
  | 'experience_company'
  | 'experience_dates'
  | 'experience_responsibilities'
  | 'experience_results'
  | 'experience_more'
  | 'personal_name'
  | 'personal_location'
  | 'personal_headline'
  | 'personal_links'
  | 'personal_summary'
  | 'project_name'
  | 'project_problem'
  | 'project_contribution'
  | 'project_tech'
  | 'project_outcome'
  | 'project_url'
  | 'project_more'
  | 'skills'
  | 'achievement'
  | 'certification'
  | 'leadership'
  | 'volunteering'
  | 'additional';

/** Which repeated block a question belongs to (education/experience/project). */
export interface InterviewQuestionContext {
  education?: number;
  experience?: number;
  project?: number;
}

export interface InterviewQuestionPlan {
  /** Stable id for this occurrence, e.g. `project_tech:0`. */
  key: string;
  kind: InterviewQuestionKind;
  section: InterviewSection;
  prompt: string;
  hint: string | null;
  optional: boolean;
  multiline: boolean;
  placeholder: string | null;
  context: InterviewQuestionContext;
}

export interface InterviewTurn {
  id: string;
  questionKey: string;
  kind: InterviewQuestionKind;
  section: InterviewSection;
  prompt: string;
  context: InterviewQuestionContext;
  raw: string;
  skipped: boolean;
  at: string;
}

export interface InterviewExtraEntry {
  id: string;
  title: string;
  organization: string;
  detail: string;
  date: string;
}

export interface InterviewExtras {
  achievements: InterviewExtraEntry[];
  leadership: InterviewExtraEntry[];
  volunteering: InterviewExtraEntry[];
  additionalInformation: string;
}

/** Saved with the career profile so raw answers and extras are not lost. */
export interface InterviewData {
  version: 1;
  completedAt: string;
  turns: InterviewTurn[];
  extras: InterviewExtras;
  missing: string[];
}

/** Local, automatically saved progress for one user. */
export interface InterviewDraft {
  version: 1;
  userId: string;
  startedAt: string;
  updatedAt: string;
  turns: InterviewTurn[];
}

export interface InterviewPlanState {
  /** Every question in order, including the one waiting for an answer. */
  questions: InterviewQuestionPlan[];
  /** The question waiting for an answer, or null when the interview is done. */
  next: InterviewQuestionPlan | null;
  done: boolean;
}

export interface InterviewProfileResult {
  profile: import('./profileTypes').CareerProfile;
  data: InterviewData;
  missing: string[];
  notes: Record<string, string>;
}

export function emptyInterviewExtras(): InterviewExtras {
  return {
    achievements: [],
    leadership: [],
    volunteering: [],
    additionalInformation: '',
  };
}

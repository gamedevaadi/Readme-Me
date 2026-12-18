import { INTERVIEW_SECTION_META } from '../content/interview';
import {
  emptyInterviewExtras,
  type InterviewData,
  type InterviewDraft,
  type InterviewExtraEntry,
  type InterviewExtras,
  type InterviewPlanState,
  type InterviewProfileResult,
  type InterviewQuestionContext,
  type InterviewQuestionKind,
  type InterviewQuestionPlan,
  type InterviewSection,
  type InterviewTurn,
} from './interviewTypes';
import {
  emptyProfile,
  newProfileItemId,
  type CareerProfile,
  type CertificationItem,
  type EducationItem,
  type ExperienceItem,
  type ProjectItem,
  type SkillItem,
} from './profileTypes';
import {
  normalizeGithubUsername,
  parseLanguagesInput,
  sanitizeHttpUrl,
  sanitizeLinkedinUrl,
} from './profileValidation';

/* -------------------------------------------------------------------------- */
/* Question copy                                                              */
/* -------------------------------------------------------------------------- */

interface QuestionCopy {
  prompt: string;
  hint: string | null;
  optional: boolean;
  multiline: boolean;
  placeholder: string | null;
  section: InterviewSection;
}

const QUESTION_COPY: Record<InterviewQuestionKind, QuestionCopy> = {
  current_focus: {
    prompt: "Let's get to know you. What are you currently studying or working on?",
    hint: 'A sentence is enough. I will ask for details only where they help.',
    optional: true,
    multiline: true,
    placeholder: 'I am studying computer science at… or I work as a…',
    section: 'intro',
  },
  focus_clarify: {
    prompt: 'Should I treat that mainly as study, work, a project, or something else?',
    hint: 'Tell me in your own words and I will pick the right follow-up questions.',
    optional: true,
    multiline: false,
    placeholder: 'Mainly study, with a part-time job…',
    section: 'intro',
  },
  education_school: {
    prompt: 'Which school, college or program is that?',
    hint: null,
    optional: false,
    multiline: false,
    placeholder: 'University of…, or a bootcamp or course name',
    section: 'education',
  },
  education_degree: {
    prompt: 'What are you studying there?',
    hint: 'A degree, major, course or qualification.',
    optional: true,
    multiline: false,
    placeholder: 'BSc Computer Science',
    section: 'education',
  },
  education_dates: {
    prompt: 'When did you start, and when do you expect to finish?',
    hint: 'Years are fine, like 2022 to 2026. Skip if you would rather not say.',
    optional: true,
    multiline: false,
    placeholder: '2022 – 2026',
    section: 'education',
  },
  education_more: {
    prompt: 'Any other qualification you want to add? Tell me the school or program, or skip.',
    hint: null,
    optional: true,
    multiline: false,
    placeholder: 'Another school or course',
    section: 'education',
  },
  experience_title: {
    prompt: 'What is your role or job title?',
    hint: null,
    optional: false,
    multiline: false,
    placeholder: 'Software engineer',
    section: 'experience',
  },
  experience_company: {
    prompt: 'Where do you do that work?',
    hint: 'A company, organisation, client or “freelance” is fine.',
    optional: true,
    multiline: false,
    placeholder: 'Company or organisation',
    section: 'experience',
  },
  experience_dates: {
    prompt: 'When did this role start, and is it still current?',
    hint: 'Years are fine. Say “present” if you are still there.',
    optional: true,
    multiline: false,
    placeholder: '2023 – present',
    section: 'experience',
  },
  experience_responsibilities: {
    prompt: 'What responsibilities did you handle there?',
    hint: 'Keep it to what you actually did. I will not add anything you did not say.',
    optional: true,
    multiline: true,
    placeholder: 'Built…, reviewed…, supported…',
    section: 'experience',
  },
  experience_results: {
    prompt: 'Did you achieve any measurable results?',
    hint: 'Share only numbers you can stand behind. Skip if you do not have any.',
    optional: true,
    multiline: true,
    placeholder: 'Reduced build time by…, supported… users…',
    section: 'experience',
  },
  experience_more: {
    prompt: 'If you have another role, what is the job title? Otherwise skip.',
    hint: 'I will ask for the company next.',
    optional: true,
    multiline: false,
    placeholder: 'Another job title',
    section: 'experience',
  },
  personal_name: {
    prompt: 'What name should appear on your profile?',
    hint: null,
    optional: false,
    multiline: false,
    placeholder: 'Your full name',
    section: 'personal',
  },
  personal_location: {
    prompt: 'Where are you based?',
    hint: 'City and country is enough. Skip if you would rather not share it.',
    optional: true,
    multiline: false,
    placeholder: 'Berlin, Germany',
    section: 'personal',
  },
  personal_headline: {
    prompt: 'How would you describe what you do in one line?',
    hint: 'This becomes your headline. Skip and I will leave it blank.',
    optional: true,
    multiline: false,
    placeholder: 'Computer science student and backend developer',
    section: 'personal',
  },
  personal_links: {
    prompt: 'Where can someone find you online? Share a website, GitHub or LinkedIn link, or skip.',
    hint: 'Only the links you paste are added.',
    optional: true,
    multiline: false,
    placeholder: 'https://github.com/you, https://linkedin.com/in/you',
    section: 'personal',
  },
  personal_summary: {
    prompt: 'In a few sentences, what should your profile say about you?',
    hint: 'This becomes your bio. Skip and I will leave it blank.',
    optional: true,
    multiline: true,
    placeholder: 'I am a…',
    section: 'personal',
  },
  project_name: {
    prompt: "Tell me about a project you'd like on your resume. What is it called?",
    hint: 'Skip if you do not want to add a project right now.',
    optional: true,
    multiline: false,
    placeholder: 'Project name',
    section: 'projects',
  },
  project_problem: {
    prompt: 'What problem does this project solve?',
    hint: null,
    optional: true,
    multiline: true,
    placeholder: 'It helps…',
    section: 'projects',
  },
  project_contribution: {
    prompt: 'What was your contribution?',
    hint: 'What did you personally build, design or lead?',
    optional: true,
    multiline: true,
    placeholder: 'I built…',
    section: 'projects',
  },
  project_tech: {
    prompt: 'Which technologies did you use?',
    hint: 'Separate them with commas.',
    optional: true,
    multiline: false,
    placeholder: 'React, TypeScript, PostgreSQL',
    section: 'projects',
  },
  project_outcome: {
    prompt: 'What was the outcome?',
    hint: 'Only what actually happened. Skip if it is still in progress.',
    optional: true,
    multiline: true,
    placeholder: 'Shipped to…, used by…',
    section: 'projects',
  },
  project_url: {
    prompt: 'Is there a link for this project? Paste it, or skip.',
    hint: null,
    optional: true,
    multiline: false,
    placeholder: 'https://github.com/you/project',
    section: 'projects',
  },
  project_more: {
    prompt: 'If you want to add another project, give it a name. Otherwise skip.',
    hint: null,
    optional: true,
    multiline: false,
    placeholder: 'Another project name',
    section: 'projects',
  },
  skills: {
    prompt: 'Which tools, languages or skills do you use most? List them separated by commas, or skip.',
    hint: 'These become skills on your profile.',
    optional: true,
    multiline: true,
    placeholder: 'TypeScript, Python, SQL',
    section: 'skills',
  },
  achievement: {
    prompt: "Any achievement or award you're proud of? Describe it, or skip.",
    hint: 'Only what you actually achieved.',
    optional: true,
    multiline: true,
    placeholder: 'Won…, published…',
    section: 'achievements',
  },
  certification: {
    prompt: 'Any certification or licence? Include the name, issuer and year if you have them, or skip.',
    hint: 'One per line is fine.',
    optional: true,
    multiline: true,
    placeholder: 'AWS Certified Solutions Architect, Amazon Web Services, 2024',
    section: 'certifications',
  },
  leadership: {
    prompt: 'Any leadership role? A club, team or committee counts. Role and organisation is enough, or skip.',
    hint: null,
    optional: true,
    multiline: true,
    placeholder: 'Team lead at…',
    section: 'leadership',
  },
  volunteering: {
    prompt: 'Any volunteering you would like to include? Role and organisation is enough, or skip.',
    hint: null,
    optional: true,
    multiline: true,
    placeholder: 'Volunteer at…',
    section: 'volunteering',
  },
  additional: {
    prompt: 'Anything else you want your profile to know? Add it here, or skip.',
    hint: 'This is kept as additional information, not turned into a skill or achievement.',
    optional: true,
    multiline: true,
    placeholder: 'Anything that does not fit above…',
    section: 'additional',
  },
};

const PROGRESS_QUESTION_KINDS = new Set<InterviewQuestionKind>([
  'personal_name',
  'personal_location',
  'personal_headline',
  'personal_links',
  'personal_summary',
  'education_school',
  'education_degree',
  'education_dates',
  'education_more',
  'experience_title',
  'experience_company',
  'experience_dates',
  'experience_responsibilities',
  'experience_results',
  'experience_more',
  'project_name',
  'project_problem',
  'project_contribution',
  'project_tech',
  'project_outcome',
  'project_url',
  'project_more',
  'skills',
  'achievement',
  'certification',
  'leadership',
  'volunteering',
  'additional',
]);

function questionKey(kind: InterviewQuestionKind, context: InterviewQuestionContext): string {
  return [kind, context.education ?? '-', context.experience ?? '-', context.project ?? '-'].join(':');
}

function makeQuestion(
  kind: InterviewQuestionKind,
  context: InterviewQuestionContext = {},
): InterviewQuestionPlan {
  const copy = QUESTION_COPY[kind];
  return {
    key: questionKey(kind, context),
    kind,
    section: copy.section,
    prompt: copy.prompt,
    hint: copy.hint,
    optional: copy.optional,
    multiline: copy.multiline,
    placeholder: copy.placeholder,
    context,
  };
}

/* -------------------------------------------------------------------------- */
/* Adaptive planning                                                          */
/* -------------------------------------------------------------------------- */

type Focus = 'education' | 'work' | 'both' | 'other';

function detectFocus(raw: string): Focus {
  const text = raw.toLowerCase();
  const education =
    /\b(study|studying|student|university|college|school|degree|major|course|bootcamp|phd|master|bachelor|class|learning)\b/.test(
      text,
    );
  const work =
    /\b(work|working|job|role|engineer|developer|designer|analyst|manager|intern|internship|employed|company|freelance|startup|consultant|teacher|researcher)\b/.test(
      text,
    );
  if (education && work) return 'both';
  if (education) return 'education';
  if (work) return 'work';
  return 'other';
}

function focusIncludes(focus: Focus, wanted: 'education' | 'work'): boolean {
  return focus === wanted || focus === 'both';
}

function isNegative(raw: string): boolean {
  const text = raw.trim().toLowerCase();
  if (!text) return true;
  return /^(no|nope|none|nothing|skip|not now|that'?s all|no thanks|no more|nothing else)\b/.test(text) ||
    /\b(don'?t have|do not have|nothing else|no other)\b/.test(text);
}

function baseHasPersonal(base: CareerProfile): boolean {
  const b = base.basics;
  return Boolean(b.fullName || b.headline || b.location || b.bio || b.website || b.linkedinUrl || b.githubUsername);
}

function baseSectionHasData(base: CareerProfile, extras: InterviewExtras, section: InterviewSection): boolean {
  switch (section) {
    case 'intro':
      return false;
    case 'personal':
      return baseHasPersonal(base);
    case 'education':
      return base.education.length > 0;
    case 'experience':
      return base.experience.length > 0;
    case 'projects':
      return base.projects.length > 0;
    case 'skills':
      return base.skills.length > 0;
    case 'achievements':
      return extras.achievements.length > 0;
    case 'certifications':
      return base.certifications.length > 0;
    case 'leadership':
      return extras.leadership.length > 0;
    case 'volunteering':
      return extras.volunteering.length > 0;
    case 'additional':
      return extras.additionalInformation.trim().length > 0;
  }
}

function extrasFromBase(base: CareerProfile): InterviewExtras {
  const saved = base.interviewData?.extras;
  if (!saved) return emptyInterviewExtras();
  return {
    achievements: Array.isArray(saved.achievements)
      ? saved.achievements.map((entry) => ({ ...entry }))
      : [],
    leadership: Array.isArray(saved.leadership) ? saved.leadership.map((entry) => ({ ...entry })) : [],
    volunteering: Array.isArray(saved.volunteering)
      ? saved.volunteering.map((entry) => ({ ...entry }))
      : [],
    additionalInformation:
      typeof saved.additionalInformation === 'string' ? saved.additionalInformation : '',
  };
}

function shouldAsk(
  kind: InterviewQuestionKind,
  base: CareerProfile,
  extras: InterviewExtras,
): boolean {
  switch (kind) {
    case 'personal_name':
      return !base.basics.fullName.trim();
    case 'personal_location':
      return !base.basics.location.trim();
    case 'personal_headline':
      return !base.basics.headline.trim();
    case 'personal_links':
      return !base.basics.website.trim() || !base.basics.linkedinUrl.trim() || !base.basics.githubUsername.trim();
    case 'personal_summary':
      return !base.basics.bio.trim();
    case 'education_school':
      return base.education.length === 0;
    case 'experience_title':
      return base.experience.length === 0;
    case 'project_name':
      return base.projects.length === 0;
    case 'skills':
      return base.skills.length === 0;
    case 'certification':
      return base.certifications.length === 0;
    case 'achievement':
      return extras.achievements.length === 0;
    case 'leadership':
      return extras.leadership.length === 0;
    case 'volunteering':
      return extras.volunteering.length === 0;
    case 'additional':
      return extras.additionalInformation.trim().length === 0;
    default:
      return true;
  }
}

function addPersonalBlock(
  add: (kind: InterviewQuestionKind, context?: InterviewQuestionContext) => void,
) {
  add('personal_name');
  add('personal_location');
  add('personal_headline');
  add('personal_links');
  add('personal_summary');
  add('project_name', { project: 0 });
  add('skills');
  add('achievement');
  add('certification');
  add('leadership');
  add('volunteering');
  add('additional');
}

function followUps(
  question: InterviewQuestionPlan,
  turn: InterviewTurn,
  add: (kind: InterviewQuestionKind, context?: InterviewQuestionContext) => void,
) {
  const education = question.context.education ?? 0;
  const experience = question.context.experience ?? 0;
  const project = question.context.project ?? 0;

  if (turn.skipped && question.kind !== 'current_focus' && question.kind !== 'focus_clarify') {
    return;
  }

  switch (question.kind) {
    case 'current_focus':
    case 'focus_clarify': {
      if (turn.skipped) {
        addPersonalBlock(add);
        return;
      }
      const focus = detectFocus(turn.raw);
      if (question.kind === 'current_focus' && focus === 'other') {
        add('focus_clarify');
        addPersonalBlock(add);
        return;
      }
      if (focusIncludes(focus, 'education')) add('education_school', { education: 0 });
      if (focusIncludes(focus, 'work')) add('experience_title', { experience: 0 });
      addPersonalBlock(add);
      return;
    }
    case 'education_school':
      add('education_degree', { education });
      add('education_dates', { education });
      add('education_more', { education });
      return;
    case 'education_more': {
      if (isNegative(turn.raw)) return;
      const next = education + 1;
      add('education_degree', { education: next });
      add('education_dates', { education: next });
      add('education_more', { education: next });
      return;
    }
    case 'experience_title':
      add('experience_company', { experience });
      add('experience_dates', { experience });
      add('experience_responsibilities', { experience });
      add('experience_results', { experience });
      add('experience_more', { experience });
      return;
    case 'experience_more': {
      if (isNegative(turn.raw)) return;
      const next = experience + 1;
      add('experience_company', { experience: next });
      add('experience_dates', { experience: next });
      add('experience_responsibilities', { experience: next });
      add('experience_results', { experience: next });
      add('experience_more', { experience: next });
      return;
    }
    case 'project_name':
    case 'project_more': {
      if (isNegative(turn.raw)) return;
      const index = question.kind === 'project_more' ? project + 1 : project;
      add('project_problem', { project: index });
      add('project_contribution', { project: index });
      add('project_tech', { project: index });
      add('project_outcome', { project: index });
      add('project_url', { project: index });
      add('project_more', { project: index });
      return;
    }
    default:
      return;
  }
}

/**
 * Replays answered turns and returns the question sequence for this person.
 * Only the questions that are useful (not already answered by an import) are
 * included, which is what makes the interview adaptive.
 */
export function buildInterviewPlan(base: CareerProfile, turns: InterviewTurn[]): InterviewPlanState {
  const extras = extrasFromBase(base);
  const questions: InterviewQuestionPlan[] = [];
  const queue: InterviewQuestionPlan[] = [];

  const add = (kind: InterviewQuestionKind, context: InterviewQuestionContext = {}) => {
    if (!shouldAsk(kind, base, extras)) return;
    queue.push(makeQuestion(kind, context));
  };

  add('current_focus');

  let consumed = 0;
  while (queue.length > 0) {
    const question = queue.shift() as InterviewQuestionPlan;
    questions.push(question);

    const turn = turns[consumed];
    if (!turn) return { questions, next: question, done: false };
    if (turn.questionKey !== question.key) return { questions, next: question, done: false };

    consumed += 1;
    if (!turn.skipped) {
      const additions: InterviewQuestionPlan[] = [];
      const collect = (kind: InterviewQuestionKind, context: InterviewQuestionContext = {}) => {
        if (!shouldAsk(kind, base, extras)) return;
        additions.push(makeQuestion(kind, context));
      };
      followUps(question, turn, collect);
      queue.unshift(...additions);
    }
  }

  return { questions, next: null, done: consumed === turns.length };
}

/** Drops saved turns that no longer match the current plan (e.g. after a code change). */
export function alignInterviewTurns(base: CareerProfile, turns: InterviewTurn[]): InterviewTurn[] {
  const accepted: InterviewTurn[] = [];
  const remaining = [...turns];
  while (remaining.length > 0) {
    const plan = buildInterviewPlan(base, accepted);
    if (!plan.next || plan.next.key !== remaining[0].questionKey) break;
    accepted.push(remaining.shift() as InterviewTurn);
  }
  return accepted;
}

/* -------------------------------------------------------------------------- */
/* Answer parsing                                                             */
/* -------------------------------------------------------------------------- */

interface WorkState {
  profile: CareerProfile;
  extras: InterviewExtras;
}

function cloneProfile(profile: CareerProfile): CareerProfile {
  return {
    ...profile,
    basics: { ...profile.basics },
    fieldSources: { ...profile.fieldSources },
    experience: profile.experience.map((item) => ({ ...item })),
    education: profile.education.map((item) => ({ ...item })),
    skills: profile.skills.map((item) => ({ ...item })),
    certifications: profile.certifications.map((item) => ({ ...item })),
    projects: profile.projects.map((item) => ({ ...item, languages: [...item.languages] })),
    sources: profile.sources.map((item) => ({ ...item })),
  };
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const index = list.findIndex((entry) => entry.id === item.id);
  if (index === -1) return [...list, item];
  const next = [...list];
  next[index] = item;
  return next;
}

function updateById<T extends { id: string }>(list: T[], id: string, update: (item: T) => T): T[] {
  return list.map((item) => (item.id === id ? update(item) : item));
}

function ensureEducation(profile: CareerProfile, index: number): EducationItem {
  const id = `interview-education-${index}`;
  const existing = profile.education.find((item) => item.id === id);
  return (
    existing ?? {
      id,
      school: '',
      degree: '',
      startDate: '',
      endDate: '',
      description: '',
      source: 'manual',
      confirmed: true,
    }
  );
}

function ensureExperience(profile: CareerProfile, index: number): ExperienceItem {
  const id = `interview-experience-${index}`;
  const existing = profile.experience.find((item) => item.id === id);
  return (
    existing ?? {
      id,
      title: '',
      company: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      description: '',
      source: 'manual',
      confirmed: true,
    }
  );
}

function ensureProject(profile: CareerProfile, index: number): ProjectItem {
  const id = `interview-project-${index}`;
  const existing = profile.projects.find((item) => item.id === id);
  return (
    existing ?? {
      id,
      name: '',
      description: '',
      url: '',
      languages: [],
      source: 'manual',
      confirmed: true,
    }
  );
}

function appendLine(existing: string, line: string): string {
  const clean = line.trim();
  if (!clean) return existing;
  const current = existing.trim();
  return current ? `${current}\n${clean}` : clean;
}

function parseYears(raw: string): { startDate: string; endDate: string; current: boolean } {
  const years = [...raw.matchAll(/\b(19|20)\d{2}\b/g)].map((match) => match[0]);
  const unique = [...new Set(years)];
  const current = /\b(present|current|now|ongoing)\b/i.test(raw);
  if (unique.length >= 2) {
    return { startDate: unique[0], endDate: current ? '' : unique[1], current };
  }
  if (unique.length === 1) {
    const expected = /\b(expect|finish|graduate|end|until)\b/i.test(raw);
    return expected
      ? { startDate: '', endDate: unique[0], current: false }
      : { startDate: unique[0], endDate: '', current };
  }
  return { startDate: '', endDate: '', current };
}

function roleAndOrganisation(raw: string): { role: string; organisation: string } {
  const text = raw.trim();
  const match = /^(.+?)\s+(?:at|with|for)\s+(.+)$/i.exec(text);
  if (match) return { role: match[1].trim(), organisation: match[2].trim() };
  const parts = text.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { role: parts[0], organisation: parts.slice(1).join(', ') };
  }
  return { role: text, organisation: '' };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function parseCertifications(raw: string, turnId: string): CertificationItem[] {
  const parts = raw
    .split(/\r?\n|;/)
    .map((part) => part.trim())
    .filter(Boolean);
  const result: CertificationItem[] = [];
  parts.forEach((part, index) => {
    let body = part;
    let issueDate = '';
    const year = /(19|20)\d{2}/.exec(body);
    if (year) {
      issueDate = year[0];
      body = body.replace(year[0], '').replace(/[()]/g, '').replace(/[,\s]+$/g, '').trim();
    }
    let authority = '';
    const from = /\s+(?:from|by)\s+(.+)$/i.exec(body);
    if (from) {
      authority = from[1].trim();
      body = body.slice(0, from.index).trim();
    } else {
      const comma = body.lastIndexOf(',');
      if (comma > 0) {
        authority = body.slice(comma + 1).trim();
        body = body.slice(0, comma).trim();
      }
    }
    if (!body) return;
    result.push({
      id: `interview-certification-${turnId}-${index}`,
      name: body,
      authority,
      issueDate,
      url: '',
      source: 'manual',
      confirmed: true,
    });
  });
  return result;
}

function extraEntry(
  prefix: string,
  turnId: string,
  raw: string,
  structured: { title?: string; organisation?: string } = {},
): InterviewExtraEntry {
  const text = raw.trim();
  const parsed = roleAndOrganisation(text);
  return {
    id: `${prefix}-${turnId}`,
    title: structured.title ?? parsed.role,
    organization: structured.organisation ?? parsed.organisation,
    detail: text,
    date: (/(19|20)\d{2}/.exec(text) ?? [''])[0],
  };
}

function applyTurn(work: WorkState, turn: InterviewTurn): string {
  if (turn.skipped) return '';
  const raw = turn.raw.trim();
  if (!raw) return 'Nothing was added because the answer was empty.';

  const education = turn.context.education ?? 0;
  const experience = turn.context.experience ?? 0;
  const project = turn.context.project ?? 0;
  const profile = work.profile;

  switch (turn.kind) {
    case 'current_focus':
    case 'focus_clarify':
      return '';

    case 'personal_name':
      if (!profile.basics.fullName.trim()) profile.basics.fullName = raw;
      return 'Added as your name.';

    case 'personal_location':
      if (!profile.basics.location.trim()) profile.basics.location = raw;
      return 'Added as your location.';

    case 'personal_headline':
      if (!profile.basics.headline.trim()) profile.basics.headline = raw;
      return 'Added as your headline.';

    case 'personal_links': {
      const urls = raw.match(/https?:\/\/[^\s,;]+/gi) ?? [];
      const bare = raw.match(/(?:^|\s)((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s,;]*)/gi) ?? [];
      const candidates = [...urls, ...bare.map((value) => value.trim())];
      let added = 0;
      for (const candidate of candidates) {
        const safe = sanitizeHttpUrl(candidate);
        if (!safe) continue;
        const linkedin = sanitizeLinkedinUrl(safe);
        if (linkedin && !profile.basics.linkedinUrl.trim()) {
          profile.basics.linkedinUrl = linkedin;
          added += 1;
          continue;
        }
        const github = /github\.com\//i.test(safe) ? normalizeGithubUsername(safe) : null;
        if (github && !profile.basics.githubUsername.trim()) {
          profile.basics.githubUsername = github;
          added += 1;
          continue;
        }
        if (!profile.basics.website.trim()) {
          profile.basics.website = safe;
          added += 1;
        }
      }
      return added
        ? 'Added the link details I could recognise.'
        : "I couldn't find a usable link in that answer, so nothing was added.";
    }

    case 'personal_summary':
      if (!profile.basics.bio.trim()) profile.basics.bio = raw;
      return 'Added as your bio.';

    case 'education_school': {
      if (isNegative(raw)) return 'No education entry was added.';
      const item = { ...ensureEducation(profile, education), school: raw };
      profile.education = upsertById(profile.education, item);
      return 'Added to education.';
    }

    case 'education_degree': {
      const id = `interview-education-${education}`;
      const item = ensureEducation(profile, education);
      profile.education = updateById(profile.education, id, (entry) => ({ ...entry, degree: raw }));
      return item.school ? 'Added the qualification.' : 'Saved the qualification.';
    }

    case 'education_dates': {
      const id = `interview-education-${education}`;
      const dates = parseYears(raw);
      profile.education = updateById(profile.education, id, (entry) => ({
        ...entry,
        startDate: dates.startDate,
        endDate: dates.endDate,
      }));
      return dates.startDate || dates.endDate
        ? 'Added the dates I could read from that.'
        : "I couldn't find a year in that answer, so the dates are left blank.";
    }

    case 'education_more': {
      if (isNegative(raw)) return 'No extra qualification was added.';
      const next = education + 1;
      const item = { ...ensureEducation(profile, next), school: raw };
      profile.education = upsertById(profile.education, item);
      return 'Added another qualification.';
    }

    case 'experience_title': {
      if (isNegative(raw)) return 'No role was added.';
      const item = { ...ensureExperience(profile, experience), title: raw };
      profile.experience = upsertById(profile.experience, item);
      return 'Added the role.';
    }

    case 'experience_company': {
      const id = `interview-experience-${experience}`;
      const item = ensureExperience(profile, experience);
      profile.experience = upsertById(profile.experience, item);
      profile.experience = updateById(profile.experience, id, (entry) => ({ ...entry, company: raw }));
      return 'Added the organisation.';
    }

    case 'experience_dates': {
      const id = `interview-experience-${experience}`;
      const dates = parseYears(raw);
      profile.experience = updateById(profile.experience, id, (entry) => ({
        ...entry,
        startDate: dates.startDate,
        endDate: dates.endDate,
        current: dates.current,
      }));
      return dates.startDate || dates.endDate || dates.current
        ? 'Added the dates I could read from that.'
        : "I couldn't find a date in that answer, so the dates are left blank.";
    }

    case 'experience_responsibilities': {
      if (isNegative(raw)) return 'No responsibilities were added.';
      const id = `interview-experience-${experience}`;
      profile.experience = updateById(profile.experience, id, (entry) => ({
        ...entry,
        description: appendLine(entry.description, raw),
      }));
      return 'Added your responsibilities exactly as you described them.';
    }

    case 'experience_results': {
      if (isNegative(raw)) return 'No results were added.';
      const id = `interview-experience-${experience}`;
      profile.experience = updateById(profile.experience, id, (entry) => ({
        ...entry,
        description: appendLine(entry.description, `Results: ${raw}`),
      }));
      return 'Added your results exactly as you described them.';
    }

    case 'experience_more': {
      if (isNegative(raw)) return 'No extra role was added.';
      const next = experience + 1;
      const item = { ...ensureExperience(profile, next), title: raw };
      profile.experience = upsertById(profile.experience, item);
      return 'Added another role.';
    }

    case 'project_name': {
      if (isNegative(raw)) return 'No project was added.';
      const item = { ...ensureProject(profile, project), name: raw };
      profile.projects = upsertById(profile.projects, item);
      return 'Added the project.';
    }

    case 'project_more': {
      if (isNegative(raw)) return 'No extra project was added.';
      const next = project + 1;
      const item = { ...ensureProject(profile, next), name: raw };
      profile.projects = upsertById(profile.projects, item);
      return 'Added another project.';
    }

    case 'project_problem': {
      if (isNegative(raw)) return 'No problem statement was added.';
      const id = `interview-project-${project}`;
      profile.projects = updateById(profile.projects, id, (entry) => ({
        ...entry,
        description: appendLine(entry.description, `Problem: ${raw}`),
      }));
      return 'Added the problem you described.';
    }

    case 'project_contribution': {
      if (isNegative(raw)) return 'No contribution was added.';
      const id = `interview-project-${project}`;
      profile.projects = updateById(profile.projects, id, (entry) => ({
        ...entry,
        description: appendLine(entry.description, `Contribution: ${raw}`),
      }));
      return 'Added your contribution.';
    }

    case 'project_tech': {
      if (isNegative(raw)) return 'No technologies were added.';
      const id = `interview-project-${project}`;
      const languages = parseLanguagesInput(raw);
      profile.projects = updateById(profile.projects, id, (entry) => ({ ...entry, languages }));
      return languages.length ? 'Added the technologies you listed.' : 'No technologies were found in that answer.';
    }

    case 'project_outcome': {
      if (isNegative(raw)) return 'No outcome was added.';
      const id = `interview-project-${project}`;
      profile.projects = updateById(profile.projects, id, (entry) => ({
        ...entry,
        description: appendLine(entry.description, `Outcome: ${raw}`),
      }));
      return 'Added the outcome exactly as you described it.';
    }

    case 'project_url': {
      const id = `interview-project-${project}`;
      const url = sanitizeHttpUrl(raw);
      if (!url) return "That doesn't look like a web address, so no link was added.";
      profile.projects = updateById(profile.projects, id, (entry) => ({ ...entry, url }));
      return 'Added the project link.';
    }

    case 'skills': {
      if (isNegative(raw)) return 'No skills were added.';
      const names = parseLanguagesInput(raw);
      let added = 0;
      for (const name of names) {
        const id = `interview-skill-${slugify(name)}`;
        const duplicate = profile.skills.some(
          (skill) => skill.id !== id && skill.name.trim().toLowerCase() === name.toLowerCase(),
        );
        if (duplicate) continue;
        const item: SkillItem = { id, name, source: 'manual', confirmed: true };
        profile.skills = upsertById(profile.skills, item);
        added += 1;
      }
      return added ? 'Added those skills.' : 'Those skills were already on your profile.';
    }

    case 'certification': {
      if (isNegative(raw)) return 'No certification was added.';
      const items = parseCertifications(raw, turn.id);
      if (!items.length) return 'No certification details were found in that answer.';
      for (const item of items) profile.certifications = upsertById(profile.certifications, item);
      return 'Added the certification details I could read.';
    }

    case 'achievement': {
      if (isNegative(raw)) return 'No achievement was added.';
      const entry = extraEntry('interview-achievement', turn.id, raw);
      work.extras.achievements = upsertById(work.extras.achievements, entry);
      return 'Kept as an achievement.';
    }

    case 'leadership': {
      if (isNegative(raw)) return 'No leadership entry was added.';
      const entry = extraEntry('interview-leadership', turn.id, raw);
      work.extras.leadership = upsertById(work.extras.leadership, entry);
      return 'Kept as a leadership entry.';
    }

    case 'volunteering': {
      if (isNegative(raw)) return 'No volunteering entry was added.';
      const entry = extraEntry('interview-volunteering', turn.id, raw);
      work.extras.volunteering = upsertById(work.extras.volunteering, entry);
      return 'Kept as a volunteering entry.';
    }

    case 'additional':
      if (isNegative(raw)) return 'No additional information was added.';
      work.extras.additionalInformation = raw;
      return 'Kept as additional information.';

    default:
      return '';
  }
}

interface BuildResult {
  profile: CareerProfile;
  extras: InterviewExtras;
  notes: Record<string, string>;
}

function rebuild(base: CareerProfile, turns: InterviewTurn[]): BuildResult {
  const work: WorkState = {
    profile: cloneProfile(base),
    extras: extrasFromBase(base),
  };
  const notes: Record<string, string> = {};
  for (const turn of turns) {
    notes[turn.id] = applyTurn(work, turn);
  }
  return { profile: work.profile, extras: work.extras, notes };
}

/* -------------------------------------------------------------------------- */
/* Results, progress and persistence                                          */
/* -------------------------------------------------------------------------- */

function sectionHasData(profile: CareerProfile, extras: InterviewExtras, section: InterviewSection): boolean {
  return baseSectionHasData(profile, extras, section);
}

function missingInformation(
  base: CareerProfile,
  turns: InterviewTurn[],
  profile: CareerProfile,
  extras: InterviewExtras,
): string[] {
  const plan = buildInterviewPlan(base, turns);
  const asked = new Set(plan.questions.map((question) => question.section));
  const missing: string[] = [];
  const add = (label: string) => {
    if (!missing.includes(label)) missing.push(label);
  };

  if (!profile.basics.fullName.trim()) add('Full name');
  if (!profile.basics.location.trim()) add('Location');
  if (!profile.basics.headline.trim()) add('Headline');
  if (!profile.basics.bio.trim()) add('Short summary');
  if (turns.some((turn) => turn.kind === 'current_focus' && turn.skipped)) {
    add('Current role or study');
  }

  for (const section of Object.keys(INTERVIEW_SECTION_META) as InterviewSection[]) {
    if (section === 'intro' || section === 'personal' || section === 'additional') continue;
    if (asked.has(section) && !sectionHasData(profile, extras, section)) {
      add(INTERVIEW_SECTION_META[section].label);
    }
  }

  return missing;
}

/** Final structured result: normalised profile + original turns + missing flags. */
export function buildInterviewResult(base: CareerProfile, turns: InterviewTurn[]): InterviewProfileResult {
  const built = rebuild(base, turns);
  const missing = missingInformation(base, turns, built.profile, built.extras);
  const data: InterviewData = {
    version: 1,
    completedAt: new Date().toISOString(),
    turns: [...(base.interviewData?.turns ?? []), ...turns],
    extras: built.extras,
    missing,
  };
  return {
    profile: { ...built.profile, interviewData: data },
    data,
    missing,
    notes: built.notes,
  };
}

export interface InterviewProgress {
  covered: InterviewSection[];
  current: InterviewSection | null;
  percent: number;
}

/** Lightweight progress for the UI: topics handled so far, not question count. */
export function interviewProgress(base: CareerProfile, turns: InterviewTurn[], current: InterviewSection | null): InterviewProgress {
  const extras = extrasFromBase(base);
  const sections = Object.values(INTERVIEW_SECTION_META)
    .map((meta) => meta.id)
    .filter((section): section is InterviewSection => section !== 'intro');
  const covered = sections.filter(
    (section) =>
      sectionHasData(base, extras, section) || turns.some((turn) => turn.section === section),
  );
  return {
    covered,
    current: current && current !== 'intro' ? current : null,
    percent: Math.round((covered.length / sections.length) * 100),
  };
}

/** True when a question kind contributes to a progress topic. */
export function isProgressQuestion(kind: InterviewQuestionKind): boolean {
  return PROGRESS_QUESTION_KINDS.has(kind);
}

export function newInterviewTurnId(): string {
  return newProfileItemId();
}

export function createEmptyInterviewBase(): CareerProfile {
  return emptyProfile();
}

/* -------------------------------------------------------------------------- */
/* Local draft persistence                                                    */
/* -------------------------------------------------------------------------- */

const DRAFT_PREFIX = 'resume-me:career-interview:v1:';
const DRAFT_TTL_DAYS = 60;

function draftKey(userId: string): string {
  return `${DRAFT_PREFIX}${userId}`;
}

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadInterviewDraft(userId: string): InterviewDraft | null {
  if (!userId || !storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(draftKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InterviewDraft>;
    if (parsed.version !== 1 || parsed.userId !== userId || !Array.isArray(parsed.turns)) return null;
    const updated = parsed.updatedAt ? Date.parse(parsed.updatedAt) : NaN;
    if (Number.isFinite(updated) && Date.now() - updated > DRAFT_TTL_DAYS * 86_400_000) {
      window.localStorage.removeItem(draftKey(userId));
      return null;
    }
    return {
      version: 1,
      userId,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      turns: parsed.turns,
    };
  } catch {
    return null;
  }
}

export function saveInterviewDraft(draft: InterviewDraft): void {
  if (!draft.userId || !storageAvailable()) return;
  try {
    window.localStorage.setItem(draftKey(draft.userId), JSON.stringify(draft));
  } catch {
    // A full or unavailable localStorage must not break the interview.
  }
}

export function clearInterviewDraft(userId: string): void {
  if (!userId || !storageAvailable()) return;
  try {
    window.localStorage.removeItem(draftKey(userId));
  } catch {
    // Ignore storage failures.
  }
}

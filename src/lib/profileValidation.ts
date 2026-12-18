import {
  BASIC_FIELD_KEYS,
  LIST_SECTION_KEYS,
  emptyErrors,
  type BasicErrors,
  type BasicFieldKey,
  type CareerProfile,
  type ImportSelection,
  type ItemErrors,
  type ProfileBasics,
  type ProfileErrors,
  type ProfileLists,
} from './profileTypes';

/* -------------------------------------------------------------------------- */
/* Limits (mirrored by the checks in the career_profiles migration)            */
/* -------------------------------------------------------------------------- */

export const PROFILE_LIMITS = {
  fullName: 120,
  headline: 160,
  location: 120,
  bio: 2000,
  website: 300,
  linkedinUrl: 300,
  githubUsername: 39,
  avatarUrl: 500,
  experienceTitle: 120,
  experienceCompany: 120,
  experienceLocation: 120,
  experienceDescription: 2000,
  educationSchool: 160,
  educationDegree: 160,
  educationDescription: 1000,
  skillName: 60,
  certificationName: 150,
  certificationAuthority: 120,
  certificationUrl: 300,
  projectName: 100,
  projectDescription: 500,
  projectUrl: 300,
  projectLanguage: 40,
  projectLanguages: 12,
} as const;

/* -------------------------------------------------------------------------- */
/* URL & username helpers                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Turns a typed address into a safe http(s) URL. Bare domains get `https://`.
 * Returns null for anything that is not a valid web address (including
 * `javascript:` and other schemes).
 */
export function sanitizeHttpUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname || (!url.hostname.includes('.') && url.hostname !== 'localhost')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Accepts a LinkedIn personal profile URL (linkedin.com/in/… or /pub/…). */
export function sanitizeLinkedinUrl(value: string): string | null {
  const sanitized = sanitizeHttpUrl(value);
  if (!sanitized) return null;
  try {
    const url = new URL(sanitized);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const isLinkedin = host === 'linkedin.com' || host.endsWith('.linkedin.com');
    const isProfilePath = /^\/(in|pub)\/[^/]+/i.test(url.pathname);
    return isLinkedin && isProfilePath ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Accepts "octocat", "@octocat" or a github.com/octocat URL and returns the
 * bare username, or null when it cannot be a GitHub username.
 */
export function normalizeGithubUsername(value: string): string | null {
  let raw = value.trim();
  if (!raw) return null;
  if (/^(https?:\/\/)?(www\.)?github\.com\//i.test(raw)) {
    const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const url = new URL(withScheme);
      raw = url.pathname.split('/').filter(Boolean)[0] ?? '';
    } catch {
      return null;
    }
  }
  raw = raw.replace(/^@/, '');
  // GitHub: alphanumerics or single hyphens, cannot begin or end with a hyphen, max 39.
  return /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(raw) ? raw : null;
}

/* -------------------------------------------------------------------------- */
/* Dates                                                                      */
/* -------------------------------------------------------------------------- */

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface PartialDate {
  year: number;
  month: number | null;
}

/** Parses `YYYY` or `YYYY-MM`. Returns null for anything else. */
export function parsePartialDate(value: string): PartialDate | null {
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(value.trim());
  if (!match) return null;
  return { year: Number(match[1]), month: match[2] ? Number(match[2]) : null };
}

export function validateDateValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = parsePartialDate(trimmed);
  if (!parsed || parsed.year < 1900 || parsed.year > 2100) {
    return 'Use YYYY or YYYY-MM, like 2022 or 2022-03.';
  }
  return null;
}

/** Compares two partial dates; a missing month counts as the start/end of the span. */
export function isEndBeforeStart(start: string, end: string): boolean {
  const a = parsePartialDate(start);
  const b = parsePartialDate(end);
  if (!a || !b) return false;
  const aMonths = a.year * 12 + (a.month ?? 1);
  const bMonths = b.year * 12 + (b.month ?? 12);
  return bMonths < aMonths;
}

/** "2022-03" → "Mar 2022", "2022" → "2022". */
export function formatPartialDate(value: string): string {
  const parsed = parsePartialDate(value);
  if (!parsed) return value.trim();
  return parsed.month ? `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}` : String(parsed.year);
}

export function formatDateRange(startDate: string, endDate: string, current: boolean): string {
  const start = formatPartialDate(startDate);
  const end = formatPartialDate(endDate);
  if (current) return start ? `${start} – Present` : 'Present';
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return `Until ${end}`;
  return '';
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                 */
/* -------------------------------------------------------------------------- */

function included(selection: ImportSelection | undefined, group: keyof ImportSelection, id: string): boolean {
  if (!selection) return true;
  return (selection[group] as Record<string, boolean>)[id] === true;
}

function fieldIncluded(selection: ImportSelection | undefined, field: BasicFieldKey): boolean {
  if (!selection) return true;
  return selection.fields[field] === true;
}

function checkLength(value: string, max: number, message: string): string | undefined {
  return value.trim().length > max ? message : undefined;
}

export function validateBasics(
  basics: ProfileBasics,
  selection?: ImportSelection,
): BasicErrors {
  const errors: BasicErrors = {};
  const check = (key: BasicFieldKey) => fieldIncluded(selection, key);

  if (check('fullName')) {
    errors.fullName = checkLength(
      basics.fullName,
      PROFILE_LIMITS.fullName,
      `Keep your name to ${PROFILE_LIMITS.fullName} characters or fewer.`,
    );
  }
  if (check('headline')) {
    errors.headline = checkLength(
      basics.headline,
      PROFILE_LIMITS.headline,
      `Keep the headline to ${PROFILE_LIMITS.headline} characters or fewer.`,
    );
  }
  if (check('location')) {
    errors.location = checkLength(
      basics.location,
      PROFILE_LIMITS.location,
      `Keep the location to ${PROFILE_LIMITS.location} characters or fewer.`,
    );
  }
  if (check('bio')) {
    errors.bio = checkLength(
      basics.bio,
      PROFILE_LIMITS.bio,
      `Keep the bio to ${PROFILE_LIMITS.bio} characters or fewer.`,
    );
  }
  if (check('website') && basics.website.trim()) {
    errors.website =
      checkLength(basics.website, PROFILE_LIMITS.website, 'That web address is too long.') ??
      (sanitizeHttpUrl(basics.website) ? null : 'Enter a full web address, like https://example.com.');
  }
  if (check('linkedinUrl') && basics.linkedinUrl.trim()) {
    errors.linkedinUrl =
      checkLength(basics.linkedinUrl, PROFILE_LIMITS.linkedinUrl, 'That URL is too long.') ??
      (sanitizeLinkedinUrl(basics.linkedinUrl)
        ? null
        : 'Enter your LinkedIn profile URL, like https://www.linkedin.com/in/your-name.');
  }
  if (check('githubUsername') && basics.githubUsername.trim()) {
    errors.githubUsername = normalizeGithubUsername(basics.githubUsername)
      ? null
      : 'Use letters, numbers and single hyphens only — for example, octocat.';
  }
  if (check('avatarUrl') && basics.avatarUrl.trim()) {
    errors.avatarUrl =
      checkLength(basics.avatarUrl, PROFILE_LIMITS.avatarUrl, 'That photo URL is too long.') ??
      (sanitizeHttpUrl(basics.avatarUrl) ? null : 'The profile photo URL is not a valid web address.');
  }

  return errors;
}

/** Removes undefined entries so `hasItemErrors` is a simple keys check. */
function compactErrors(errors: ItemErrors): ItemErrors {
  const result: ItemErrors = {};
  for (const [key, value] of Object.entries(errors)) {
    if (value) result[key] = value;
  }
  return result;
}

export function validateLists(
  lists: ProfileLists,
  selection?: ImportSelection,
): Omit<ProfileErrors, 'basics'> {
  const experience: Record<string, ItemErrors> = {};
  for (const item of lists.experience) {
    if (!included(selection, 'experience', item.id)) continue;
    const current = Boolean(item.current);
    const errors: ItemErrors = {
      title:
        checkLength(item.title, PROFILE_LIMITS.experienceTitle, 'Keep the job title under 120 characters.') ??
        (item.title.trim() ? undefined : 'Add a job title.'),
      company:
        checkLength(
          item.company,
          PROFILE_LIMITS.experienceCompany,
          'Keep the company name under 120 characters.',
        ) ?? (item.company.trim() ? undefined : 'Add the company name.'),
      location: checkLength(
        item.location,
        PROFILE_LIMITS.experienceLocation,
        'Keep the location under 120 characters.',
      ),
      startDate: validateDateValue(item.startDate) ?? undefined,
      endDate: current ? undefined : validateDateValue(item.endDate) ?? undefined,
      description: checkLength(
        item.description,
        PROFILE_LIMITS.experienceDescription,
        `Keep the description to ${PROFILE_LIMITS.experienceDescription} characters or fewer.`,
      ),
    };
    if (
      !errors.startDate &&
      !errors.endDate &&
      !current &&
      item.startDate.trim() &&
      item.endDate.trim() &&
      isEndBeforeStart(item.startDate, item.endDate)
    ) {
      errors.endDate = "End date can't be before the start date.";
    }
    const compact = compactErrors(errors);
    if (Object.keys(compact).length) experience[item.id] = compact;
  }

  const education: Record<string, ItemErrors> = {};
  for (const item of lists.education) {
    if (!included(selection, 'education', item.id)) continue;
    const errors: ItemErrors = {
      school:
        checkLength(item.school, PROFILE_LIMITS.educationSchool, 'Keep the school name under 160 characters.') ??
        (item.school.trim() ? undefined : 'Add the school or institution.'),
      degree: checkLength(
        item.degree,
        PROFILE_LIMITS.educationDegree,
        'Keep the qualification under 160 characters.',
      ),
      startDate: validateDateValue(item.startDate) ?? undefined,
      endDate: validateDateValue(item.endDate) ?? undefined,
      description: checkLength(
        item.description,
        PROFILE_LIMITS.educationDescription,
        `Keep the notes to ${PROFILE_LIMITS.educationDescription} characters or fewer.`,
      ),
    };
    if (
      !errors.startDate &&
      !errors.endDate &&
      item.startDate.trim() &&
      item.endDate.trim() &&
      isEndBeforeStart(item.startDate, item.endDate)
    ) {
      errors.endDate = "End date can't be before the start date.";
    }
    const compact = compactErrors(errors);
    if (Object.keys(compact).length) education[item.id] = compact;
  }

  const skills: Record<string, ItemErrors> = {};
  const seenSkills = new Set<string>();
  for (const item of lists.skills) {
    if (!included(selection, 'skills', item.id)) continue;
    const key = item.name.trim().toLowerCase();
    let nameError =
      checkLength(item.name, PROFILE_LIMITS.skillName, `Keep each skill to ${PROFILE_LIMITS.skillName} characters or fewer.`) ??
      (key ? undefined : 'Add a skill name, or remove this row.');
    if (!nameError && seenSkills.has(key)) {
      nameError = 'This skill appears more than once.';
    }
    if (!nameError) seenSkills.add(key);
    const compact = compactErrors({ name: nameError });
    if (Object.keys(compact).length) skills[item.id] = compact;
  }

  const certifications: Record<string, ItemErrors> = {};
  for (const item of lists.certifications) {
    if (!included(selection, 'certifications', item.id)) continue;
    const errors: ItemErrors = {
      name:
        checkLength(item.name, PROFILE_LIMITS.certificationName, 'Keep the certification name under 150 characters.') ??
        (item.name.trim() ? undefined : 'Add the certification name.'),
      authority: checkLength(
        item.authority,
        PROFILE_LIMITS.certificationAuthority,
        'Keep the issuing organisation under 120 characters.',
      ),
      issueDate: validateDateValue(item.issueDate) ?? undefined,
      url: item.url.trim()
        ? checkLength(item.url, PROFILE_LIMITS.certificationUrl, 'That URL is too long.') ??
          (sanitizeHttpUrl(item.url) ? undefined : 'Enter a full web address, like https://example.com.')
        : undefined,
    };
    const compact = compactErrors(errors);
    if (Object.keys(compact).length) certifications[item.id] = compact;
  }

  const projects: Record<string, ItemErrors> = {};
  for (const item of lists.projects) {
    if (!included(selection, 'projects', item.id)) continue;
    const languages = item.languages.map((language) => language.trim()).filter(Boolean);
    const errors: ItemErrors = {
      name:
        checkLength(item.name, PROFILE_LIMITS.projectName, 'Keep the project name under 100 characters.') ??
        (item.name.trim() ? undefined : 'Add a project name.'),
      description: checkLength(
        item.description,
        PROFILE_LIMITS.projectDescription,
        `Keep the description to ${PROFILE_LIMITS.projectDescription} characters or fewer.`,
      ),
      url: item.url.trim()
        ? checkLength(item.url, PROFILE_LIMITS.projectUrl, 'That URL is too long.') ??
          (sanitizeHttpUrl(item.url) ? undefined : 'Enter a full web address, like https://github.com/you/project.')
        : undefined,
      languages:
        languages.length > PROFILE_LIMITS.projectLanguages
          ? `List up to ${PROFILE_LIMITS.projectLanguages} languages.`
          : languages.some((language) => language.length > PROFILE_LIMITS.projectLanguage)
            ? `Keep each language under ${PROFILE_LIMITS.projectLanguage} characters.`
            : undefined,
    };
    const compact = compactErrors(errors);
    if (Object.keys(compact).length) projects[item.id] = compact;
  }

  return { experience, education, skills, certifications, projects };
}

/** Validates everything included in the save. With no selection, everything is checked. */
export function validateProfile(profile: CareerProfile, selection?: ImportSelection): ProfileErrors {
  return {
    basics: validateBasics(profile.basics, selection),
    ...validateLists(profile, selection),
  };
}

export function hasProfileErrors(errors: ProfileErrors): boolean {
  if (Object.values(errors.basics).some(Boolean)) return true;
  return LIST_SECTION_KEYS.some((key) =>
    Object.values(errors[key]).some((item) => Object.values(item).some(Boolean)),
  );
}

export function countProfileErrors(errors: ProfileErrors): number {
  let count = Object.values(errors.basics).filter(Boolean).length;
  for (const key of LIST_SECTION_KEYS) {
    for (const item of Object.values(errors[key])) {
      count += Object.values(item).filter(Boolean).length;
    }
  }
  return count;
}

/* -------------------------------------------------------------------------- */
/* Normalisation                                                              */
/* -------------------------------------------------------------------------- */

export function parseLanguagesInput(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of text.split(/[,;\n]/)) {
    const value = part.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

export function languageListsEqual(a: string[], b: string[]): boolean {
  const left = a.map((item) => item.trim().toLowerCase()).filter(Boolean);
  const right = b.map((item) => item.trim().toLowerCase()).filter(Boolean);
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

/**
 * Trims text, turns valid loose URLs into full https URLs and clears end dates
 * on current roles. Expects the data to have passed validation already.
 */
export function normalizeProfile(profile: CareerProfile): CareerProfile {
  const basic = (value: string) => value.trim();
  const website = profile.basics.website.trim() ? sanitizeHttpUrl(profile.basics.website) ?? basic(profile.basics.website) : '';
  const linkedin = profile.basics.linkedinUrl.trim()
    ? sanitizeLinkedinUrl(profile.basics.linkedinUrl) ?? basic(profile.basics.linkedinUrl)
    : '';
  const github = profile.basics.githubUsername.trim()
    ? normalizeGithubUsername(profile.basics.githubUsername) ?? basic(profile.basics.githubUsername)
    : '';

  return {
    ...profile,
    basics: {
      fullName: basic(profile.basics.fullName),
      headline: basic(profile.basics.headline),
      location: basic(profile.basics.location),
      bio: basic(profile.basics.bio),
      website,
      linkedinUrl: linkedin,
      githubUsername: github,
      avatarUrl: profile.basics.avatarUrl.trim(),
    },
    experience: profile.experience.map((item) => ({
      ...item,
      title: item.title.trim(),
      company: item.company.trim(),
      location: item.location.trim(),
      startDate: item.startDate.trim(),
      endDate: item.current ? '' : item.endDate.trim(),
      current: Boolean(item.current),
      description: item.description.trim(),
    })),
    education: profile.education.map((item) => ({
      ...item,
      school: item.school.trim(),
      degree: item.degree.trim(),
      startDate: item.startDate.trim(),
      endDate: item.endDate.trim(),
      description: item.description.trim(),
    })),
    skills: profile.skills.map((item) => ({ ...item, name: item.name.trim() })),
    certifications: profile.certifications.map((item) => ({
      ...item,
      name: item.name.trim(),
      authority: item.authority.trim(),
      issueDate: item.issueDate.trim(),
      url: item.url.trim() ? sanitizeHttpUrl(item.url) ?? item.url.trim() : '',
    })),
    projects: profile.projects.map((item) => ({
      ...item,
      name: item.name.trim(),
      description: item.description.trim(),
      url: item.url.trim() ? sanitizeHttpUrl(item.url) ?? item.url.trim() : '',
      languages: parseLanguagesInput(item.languages.join(', ')),
    })),
  };
}

/** Adapts an error map so excluded/included items never leave stale messages behind. */
export function pruneErrors(errors: ProfileErrors, selection?: ImportSelection): ProfileErrors {
  const next = emptyErrors();
  for (const key of BASIC_FIELD_KEYS) {
    if (fieldIncluded(selection, key) && errors.basics[key]) next.basics[key] = errors.basics[key];
  }
  for (const section of LIST_SECTION_KEYS) {
    for (const [id, itemErrors] of Object.entries(errors[section])) {
      if (included(selection, section, id)) next[section][id] = itemErrors;
    }
  }
  return next;
}

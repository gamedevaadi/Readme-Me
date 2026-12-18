import type { CareerProfile, EducationItem, ExperienceItem, ProjectItem } from './profileTypes';
import { formatDateRange, formatPartialDate } from './profileValidation';
import {
  emptyResumeContact,
  emptyResumeEntry,
  emptyResumeSection,
  RESUME_SECTION_LABELS,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeSection,
  type ResumeSectionType,
} from './resumeTypes';

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(value.trim());
  }
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

/* -------------------------------------------------------------------------- */
/* Writing assistant                                                          */
/* -------------------------------------------------------------------------- */

const FILLER_WORDS = /\b(just|basically|really|very|actually|kind of|sort of|simply)\s+/gi;

/**
 * Conservative, local copy-editing. It removes filler and first-person voice,
 * tightens common weak phrases and fixes punctuation. It never adds a claim,
 * number or responsibility that was not in the original sentence.
 */
export function improveWriting(value: string): string {
  let text = value.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  text = text.replace(/^[-•*]\s*/, '');
  text = text.replace(FILLER_WORDS, '');
  text = text.replace(/^I\s+/i, '');
  text = text.replace(/\bI\s+/g, '');
  text = text.replace(/\bmy\s+/gi, '');
  text = text.replace(/\bin order to\b/gi, 'to');
  text = text.replace(/\bwas responsible for\b/gi, 'Handled');
  text = text.replace(/\bresponsible for\b/gi, 'Handled');
  text = text.replace(/\bhelped (with|to)\b/gi, 'Supported');
  text = text.replace(/\bworked on\b/gi, 'Contributed to');
  text = text.replace(/\butilized?\b/gi, 'used');
  text = text.replace(/\bleveraged\b/gi, 'used');
  text = text.replace(/\s+([,.;:])/g, '$1');
  text = text.replace(/([,.;:])(?=\S)/g, '$1 ');
  text = text.replace(/\s{2,}/g, ' ').trim();

  if (text) text = text.charAt(0).toUpperCase() + text.slice(1);
  if (text && !/[.!?]$/.test(text)) text += '.';
  return text;
}

export type WritingTarget =
  | { kind: 'sectionText'; sectionId: string }
  | { kind: 'entrySummary'; sectionId: string; entryId: string }
  | { kind: 'bullet'; sectionId: string; entryId: string; index: number };

export interface WritingSuggestion {
  id: string;
  target: WritingTarget;
  label: string;
  before: string;
  after: string;
}

function suggestion(
  target: WritingTarget,
  label: string,
  before: string,
): WritingSuggestion | null {
  const after = improveWriting(before);
  if (!after || after === before.trim()) return null;
  return {
    id: JSON.stringify(target),
    target,
    label,
    before,
    after,
  };
}

/** Up to 16 copy-editing suggestions across the document. */
export function collectWritingSuggestions(document: ResumeDocument): WritingSuggestion[] {
  const result: WritingSuggestion[] = [];

  for (const section of document.sections) {
    if (section.text.trim()) {
      const item = suggestion(
        { kind: 'sectionText', sectionId: section.id },
        `${section.title} wording`,
        section.text,
      );
      if (item) result.push(item);
    }

    for (const entry of section.entries) {
      if (entry.summary.trim()) {
        const item = suggestion(
          { kind: 'entrySummary', sectionId: section.id, entryId: entry.id },
          `${entry.title || section.title} summary`,
          entry.summary,
        );
        if (item) result.push(item);
      }
      entry.bullets.forEach((bullet, index) => {
        if (!bullet.trim()) return;
        const item = suggestion(
          { kind: 'bullet', sectionId: section.id, entryId: entry.id, index },
          `${entry.title || section.title} bullet ${index + 1}`,
          bullet,
        );
        if (item) result.push(item);
      });
    }
    if (result.length >= 16) break;
  }

  return result.slice(0, 16);
}

export function applyWritingSuggestion(
  document: ResumeDocument,
  item: WritingSuggestion,
): ResumeDocument {
  const sections = document.sections.map((section) => {
    if (section.id !== item.target.sectionId) return section;
    if (item.target.kind === 'sectionText') {
      return { ...section, text: item.after };
    }
    const target = item.target;
    const entries = section.entries.map((entry) => {
      if (target.kind === 'entrySummary') {
        return entry.id === target.entryId ? { ...entry, summary: item.after } : entry;
      }
      if (entry.id !== target.entryId) return entry;
      return {
        ...entry,
        bullets: entry.bullets.map((bullet, index) =>
          index === target.index ? item.after : bullet,
        ),
      };
    });
    return { ...section, entries };
  });
  return { ...document, sections };
}

/* -------------------------------------------------------------------------- */
/* Generation from the career profile                                         */
/* -------------------------------------------------------------------------- */

function dateRange(start: string, end: string, current: boolean): string {
  return formatDateRange(start, end, current);
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2);
}

/** Skills that overlap the target role come first; the rest keep their order. */
export function rankSkills(skills: string[], targetRole: string): string[] {
  const wanted = new Set(tokens(targetRole));
  if (wanted.size === 0) return skills;
  return [...skills].sort((a, b) => {
    const aMatch = tokens(a).some((token) => wanted.has(token)) ? 1 : 0;
    const bMatch = tokens(b).some((token) => wanted.has(token)) ? 1 : 0;
    return bMatch - aMatch;
  });
}

function experienceEntry(item: ExperienceItem): ResumeEntry {
  return {
    id: newId('entry'),
    title: item.title,
    subtitle: item.company,
    location: item.location,
    date: dateRange(item.startDate, item.endDate, item.current),
    summary: '',
    bullets: splitLines(item.description).map(improveWriting),
    tags: [],
    url: '',
  };
}

function educationEntry(item: EducationItem): ResumeEntry {
  return {
    id: newId('entry'),
    title: item.degree,
    subtitle: item.school,
    location: '',
    date: dateRange(item.startDate, item.endDate, false),
    summary: improveWriting(item.description),
    bullets: [],
    tags: [],
    url: '',
  };
}

function projectEntry(item: ProjectItem): ResumeEntry {
  return {
    id: newId('entry'),
    title: item.name,
    subtitle: item.languages.join(' · '),
    location: '',
    date: '',
    summary: '',
    bullets: splitLines(item.description).map(improveWriting),
    tags: item.languages,
    url: item.url,
  };
}

function section(
  type: ResumeSectionType,
  title: string,
  values: Partial<ResumeSection> = {},
): ResumeSection {
  return { ...emptyResumeSection(newId('section'), type), title, ...values };
}

/**
 * Turns the verified structured profile into a first resume draft. It only
 * includes sections that have real data and never fills a gap with sample copy.
 */
export function generateResumeDocument(
  profile: CareerProfile,
  options: { email?: string; targetRole?: string } = {},
): ResumeDocument {
  const basics = profile.basics;
  const contact = {
    ...emptyResumeContact(),
    fullName: basics.fullName,
    headline: basics.headline,
    email: options.email ?? '',
    location: basics.location,
    website: basics.website,
    linkedin: basics.linkedinUrl,
    github: basics.githubUsername ? `github.com/${basics.githubUsername}` : '',
  };

  const sections: ResumeSection[] = [];
  const summary = basics.bio.trim() || basics.headline.trim();
  if (summary) {
    sections.push(section('summary', 'Professional summary', { text: improveWriting(summary) }));
  }

  if (profile.experience.length) {
    sections.push(
      section('experience', 'Work experience', {
        entries: profile.experience.map(experienceEntry),
      }),
    );
  }

  if (profile.education.length) {
    sections.push(
      section('education', 'Education', { entries: profile.education.map(educationEntry) }),
    );
  }

  if (profile.projects.length) {
    sections.push(
      section('projects', 'Projects', { entries: profile.projects.map(projectEntry) }),
    );
  }

  if (profile.skills.length) {
    sections.push(
      section('skills', 'Skills', {
        tags: rankSkills(
          unique(profile.skills.map((skill) => skill.name)),
          options.targetRole ?? '',
        ),
      }),
    );
  }

  const extras = profile.interviewData?.extras;
  if (extras?.achievements.length) {
    sections.push(
      section('achievements', 'Achievements', {
        entries: extras.achievements.map((item) => ({
          ...emptyResumeEntry(newId('entry')),
          title: item.title,
          subtitle: item.organization,
          date: item.date,
          summary: item.detail,
        })),
      }),
    );
  }

  if (profile.certifications.length) {
    sections.push(
      section('certifications', 'Certifications', {
        entries: profile.certifications.map((item) => ({
          ...emptyResumeEntry(newId('entry')),
          title: item.name,
          subtitle: item.authority,
          date: item.issueDate ? formatPartialDate(item.issueDate) : '',
          url: item.url,
        })),
      }),
    );
  }

  if (extras?.leadership.length) {
    sections.push(
      section('leadership', 'Leadership', {
        entries: extras.leadership.map((item) => ({
          ...emptyResumeEntry(newId('entry')),
          title: item.title,
          subtitle: item.organization,
          date: item.date,
          summary: item.detail,
        })),
      }),
    );
  }

  if (extras?.volunteering.length) {
    sections.push(
      section('volunteering', 'Volunteering', {
        entries: extras.volunteering.map((item) => ({
          ...emptyResumeEntry(newId('entry')),
          title: item.title,
          subtitle: item.organization,
          date: item.date,
          summary: item.detail,
        })),
      }),
    );
  }

  return { version: 1, contact, sections };
}

/* -------------------------------------------------------------------------- */
/* Reading and normalising saved JSON                                         */
/* -------------------------------------------------------------------------- */

function toEntry(value: unknown): ResumeEntry | null {
  if (!isRecord(value)) return null;
  return {
    id: stringValue(value.id) || newId('entry'),
    title: stringValue(value.title),
    subtitle: stringValue(value.subtitle),
    location: stringValue(value.location),
    date: stringValue(value.date),
    summary: stringValue(value.summary),
    bullets: stringArray(value.bullets),
    tags: stringArray(value.tags),
    url: stringValue(value.url),
  };
}

function toSection(value: unknown): ResumeSection | null {
  if (!isRecord(value)) return null;
  const type = stringValue(value.type) as ResumeSectionType;
  if (!(type in RESUME_SECTION_LABELS)) return null;
  const entries = Array.isArray(value.entries)
    ? value.entries.map(toEntry).filter((entry): entry is ResumeEntry => entry !== null)
    : [];
  return {
    id: stringValue(value.id) || newId('section'),
    type,
    title: stringValue(value.title) || RESUME_SECTION_LABELS[type],
    visible: booleanValue(value.visible, true),
    text: stringValue(value.text),
    entries,
    tags: stringArray(value.tags),
  };
}

export function resumeDocumentFromJson(value: unknown): ResumeDocument | null {
  if (!isRecord(value) || value.version !== 1) return null;
  const contact = isRecord(value.contact) ? value.contact : {};
  const sections = Array.isArray(value.sections)
    ? value.sections.map(toSection).filter((item): item is ResumeSection => item !== null)
    : [];
  return {
    version: 1,
    contact: {
      fullName: stringValue(contact.fullName),
      headline: stringValue(contact.headline),
      email: stringValue(contact.email),
      phone: stringValue(contact.phone),
      location: stringValue(contact.location),
      website: stringValue(contact.website),
      linkedin: stringValue(contact.linkedin),
      github: stringValue(contact.github),
    },
    sections,
  };
}

export function resumeHasContent(document: ResumeDocument): boolean {
  if (document.contact.fullName.trim()) return true;
  return document.sections.some(
    (section) =>
      section.text.trim() ||
      section.tags.length > 0 ||
      section.entries.some(
        (entry) =>
          entry.title.trim() ||
          entry.summary.trim() ||
          entry.bullets.some((bullet) => bullet.trim()),
      ),
  );
}

/* -------------------------------------------------------------------------- */
/* Document mutations                                                         */
/* -------------------------------------------------------------------------- */

export function moveSection(
  document: ResumeDocument,
  sectionId: string,
  direction: -1 | 1,
): ResumeDocument {
  const index = document.sections.findIndex((section) => section.id === sectionId);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= document.sections.length) return document;
  const sections = [...document.sections];
  [sections[index], sections[next]] = [sections[next], sections[index]];
  return { ...document, sections };
}

export function updateSection(
  document: ResumeDocument,
  sectionId: string,
  update: Partial<ResumeSection>,
): ResumeDocument {
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.id === sectionId ? { ...section, ...update } : section,
    ),
  };
}

export function removeSection(document: ResumeDocument, sectionId: string): ResumeDocument {
  return { ...document, sections: document.sections.filter((section) => section.id !== sectionId) };
}

export function addSection(document: ResumeDocument, type: ResumeSectionType): ResumeDocument {
  const base = emptyResumeSection(newId('section'), type);
  if (type === 'summary') base.text = '';
  return { ...document, sections: [...document.sections, base] };
}

export function addEntry(document: ResumeDocument, sectionId: string): ResumeDocument {
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.id === sectionId
        ? { ...section, entries: [...section.entries, emptyResumeEntry(newId('entry'))] }
        : section,
    ),
  };
}

export function updateEntry(
  document: ResumeDocument,
  sectionId: string,
  entryId: string,
  update: Partial<ResumeEntry>,
): ResumeDocument {
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.id === sectionId
        ? {
            ...section,
            entries: section.entries.map((entry) =>
              entry.id === entryId ? { ...entry, ...update } : entry,
            ),
          }
        : section,
    ),
  };
}

export function removeEntry(
  document: ResumeDocument,
  sectionId: string,
  entryId: string,
): ResumeDocument {
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.id === sectionId
        ? { ...section, entries: section.entries.filter((entry) => entry.id !== entryId) }
        : section,
    ),
  };
}

export function moveEntry(
  document: ResumeDocument,
  sectionId: string,
  entryId: string,
  direction: -1 | 1,
): ResumeDocument {
  return {
    ...document,
    sections: document.sections.map((section) => {
      if (section.id !== sectionId) return section;
      const index = section.entries.findIndex((entry) => entry.id === entryId);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= section.entries.length) return section;
      const entries = [...section.entries];
      [entries[index], entries[next]] = [entries[next], entries[index]];
      return { ...section, entries };
    }),
  };
}

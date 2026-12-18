import {
  BASIC_FIELD_KEYS,
  LIST_SECTION_KEYS,
  emptySelection,
  newProfileItemId,
  type BasicFieldKey,
  type CareerProfile,
  type CertificationItem,
  type EducationItem,
  type ExperienceItem,
  type ImportSelection,
  type ListSectionKey,
  type ProfileBasics,
  type ProfileLists,
  type ProfileSource,
  type ProjectItem,
  type SkillItem,
} from './profileTypes';

/* -------------------------------------------------------------------------- */
/* Identity keys — used to spot items that are already in the profile          */
/* -------------------------------------------------------------------------- */

function clean(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function urlKey(value: string): string {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
}

export function experienceKey(item: Pick<ExperienceItem, 'title' | 'company' | 'startDate'>): string {
  return `${clean(item.title)}|${clean(item.company)}|${item.startDate.trim()}`;
}

export function educationKey(item: Pick<EducationItem, 'school' | 'degree'>): string {
  return `${clean(item.school)}|${clean(item.degree)}`;
}

export function skillKey(item: Pick<SkillItem, 'name'>): string {
  return clean(item.name);
}

export function certificationKey(item: Pick<CertificationItem, 'name' | 'authority'>): string {
  return `${clean(item.name)}|${clean(item.authority)}`;
}

export function projectKey(item: Pick<ProjectItem, 'name' | 'url'>): string {
  return item.url.trim() ? `url:${urlKey(item.url)}` : `name:${clean(item.name)}`;
}

export function hasExistingItem(
  existing: CareerProfile,
  section: ListSectionKey,
  draftItem: ProfileLists[ListSectionKey][number],
): boolean {
  switch (section) {
    case 'experience': {
      const key = experienceKey(draftItem as ExperienceItem);
      return existing.experience.some((item) => experienceKey(item) === key);
    }
    case 'education': {
      const key = educationKey(draftItem as EducationItem);
      return existing.education.some((item) => educationKey(item) === key);
    }
    case 'skills': {
      const key = skillKey(draftItem as SkillItem);
      return existing.skills.some((item) => skillKey(item) === key);
    }
    case 'certifications': {
      const key = certificationKey(draftItem as CertificationItem);
      return existing.certifications.some((item) => certificationKey(item) === key);
    }
    case 'projects': {
      const key = projectKey(draftItem as ProjectItem);
      return existing.projects.some((item) => projectKey(item) === key);
    }
  }
}

export function normalizeComparable(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return urlKey(trimmed);
  return clean(trimmed);
}

/* -------------------------------------------------------------------------- */
/* Selection defaults for an import review                                    */
/* -------------------------------------------------------------------------- */

export interface ImportDraftOptions {
  /** Basic fields the source can fill. Others are left out of the selection. */
  fields: readonly BasicFieldKey[];
  /** List sections the source produced. Others are left out of the selection. */
  sections: readonly ListSectionKey[];
}

/**
 * Sensible defaults for the review screen:
 * - a basic field is ticked when the profile has no value yet, or the imported
 *   value is the same as the current one;
 * - an item already present in the profile starts unticked so an import can
 *   never silently overwrite or duplicate existing data.
 */
export function buildInitialSelection(
  existing: CareerProfile,
  draft: CareerProfile,
  options: ImportDraftOptions,
): ImportSelection {
  const selection = emptySelection();

  for (const field of BASIC_FIELD_KEYS) {
    const imported = draft.basics[field].trim();
    if (!options.fields.includes(field) || !imported) continue;
    const current = existing.basics[field].trim();
    selection.fields[field] =
      !current || normalizeComparable(current) === normalizeComparable(imported);
  }

  for (const section of LIST_SECTION_KEYS) {
    if (!options.sections.includes(section)) continue;
    for (const item of draft[section]) {
      selection[section][item.id] = !hasExistingItem(existing, section, item);
    }
  }

  return selection;
}

/** Basic fields whose current value differs from what the import would bring. */
export function conflictingBasics(
  existing: CareerProfile,
  draft: CareerProfile,
  fields: readonly BasicFieldKey[],
): Set<BasicFieldKey> {
  const conflicts = new Set<BasicFieldKey>();
  for (const field of fields) {
    const imported = draft.basics[field].trim();
    const current = existing.basics[field].trim();
    if (imported && current && normalizeComparable(current) !== normalizeComparable(imported)) {
      conflicts.add(field);
    }
  }
  return conflicts;
}

export function countSelected(selection: ImportSelection): number {
  let count = Object.values(selection.fields).filter(Boolean).length;
  for (const section of LIST_SECTION_KEYS) {
    count += Object.values(selection[section]).filter(Boolean).length;
  }
  return count;
}

/* -------------------------------------------------------------------------- */
/* Applying a confirmed import to an existing profile                         */
/* -------------------------------------------------------------------------- */

export interface ImportMeta {
  source: ProfileSource;
  label: string;
  detail?: string | null;
  /** ISO timestamp, injectable for tests. */
  at?: string;
}

export interface ImportOutcome {
  profile: CareerProfile;
  changedFields: BasicFieldKey[];
  added: number;
  replaced: number;
}

function findIndex<T>(items: T[], keyOf: (item: T) => string, draftItem: T): number {
  const key = keyOf(draftItem);
  return items.findIndex((item) => keyOf(item) === key);
}

/**
 * Merges the ticked parts of an import draft into `existing`. Field metadata
 * and each item are stamped with the import source and `confirmed: true`.
 * Ticked items that already exist are replaced in place (keeping their id);
 * everything unticked or not present in the draft is left untouched.
 */
export function applyImport(
  existing: CareerProfile,
  draft: CareerProfile,
  selection: ImportSelection,
  meta: ImportMeta,
): ImportOutcome {
  const basics: ProfileBasics = { ...existing.basics };
  const fieldSources = { ...existing.fieldSources };
  const changedFields: BasicFieldKey[] = [];

  for (const field of BASIC_FIELD_KEYS) {
    const value = draft.basics[field].trim();
    if (selection.fields[field] && value) {
      basics[field] = value;
      fieldSources[field] = { source: meta.source, confirmed: true };
      changedFields.push(field);
    }
  }

  let added = 0;
  let replaced = 0;
  const next: ProfileLists = {
    experience: [...existing.experience],
    education: [...existing.education],
    skills: [...existing.skills],
    certifications: [...existing.certifications],
    projects: [...existing.projects],
  };

  const take = <T extends { id: string; source: ProfileSource; confirmed: boolean }>(
    section: ListSectionKey,
    current: T[],
    draftItems: T[],
    keyOf: (item: T) => string,
  ): T[] => {
    const result = [...current];
    for (const item of draftItems) {
      if (!selection[section][item.id]) continue;
      const stamp = { ...item, source: meta.source, confirmed: true };
      const index = findIndex(result, keyOf, item);
      if (index >= 0) {
        result[index] = { ...stamp, id: result[index].id };
        replaced += 1;
      } else {
        result.push({ ...stamp, id: newProfileItemId() });
        added += 1;
      }
    }
    return result;
  };

  next.experience = take('experience', existing.experience, draft.experience, experienceKey);
  next.education = take('education', existing.education, draft.education, educationKey);
  next.skills = take('skills', existing.skills, draft.skills, skillKey);
  next.certifications = take(
    'certifications',
    existing.certifications,
    draft.certifications,
    certificationKey,
  );
  next.projects = take('projects', existing.projects, draft.projects, projectKey);

  const at = meta.at ?? new Date().toISOString();
  const record = {
    id: newProfileItemId(),
    source: meta.source,
    label: meta.label,
    detail: meta.detail?.trim() || null,
    at,
  };

  return {
    profile: {
      basics,
      fieldSources,
      ...next,
      sources: [record, ...existing.sources].slice(0, 30),
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    },
    changedFields,
    added,
    replaced,
  };
}

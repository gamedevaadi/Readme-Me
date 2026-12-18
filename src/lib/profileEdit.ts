import {
  LIST_SECTION_KEYS,
  newProfileItemId,
  type BasicFieldKey,
  type CareerProfile,
  type CertificationItem,
  type EducationItem,
  type ExperienceItem,
  type ListSectionKey,
  type ProfileSource,
  type ProjectItem,
  type SkillItem,
} from './profileTypes';

type EditableItem = {
  id: string;
  source: ProfileSource;
  confirmed: boolean;
};

/** Plain value edit that leaves provenance untouched (used in import review). */
export function setBasicsValue(profile: CareerProfile, key: BasicFieldKey, value: string): CareerProfile {
  return { ...profile, basics: { ...profile.basics, [key]: value } };
}

export function setItemValue(
  profile: CareerProfile,
  section: ListSectionKey,
  id: string,
  field: string,
  value: string | boolean | string[],
): CareerProfile {
  const items = profile[section] as unknown as Array<EditableItem & Record<string, unknown>>;
  const next = items.map((item) => (item.id === id ? { ...item, [field]: value } : item));
  return { ...profile, [section]: next } as unknown as CareerProfile;
}

export function setListItem(profile: CareerProfile, section: ListSectionKey, id: string, checked: boolean): CareerProfile {
  const items = profile[section] as unknown as Array<EditableItem & Record<string, unknown>>;
  const next = items.map((item) => (item.id === id ? { ...item, confirmed: checked } : item));
  return { ...profile, [section]: next } as unknown as CareerProfile;
}

/**
 * Manual edit of a basic field. A non-empty value becomes "Added manually";
 * clearing the field also drops its provenance.
 */
export function markBasicsEdited(profile: CareerProfile, key: BasicFieldKey, value: string): CareerProfile {
  const fieldSources = { ...profile.fieldSources };
  if (value.trim()) {
    fieldSources[key] = { source: 'manual', confirmed: true };
  } else {
    delete fieldSources[key];
  }
  return { ...profile, basics: { ...profile.basics, [key]: value }, fieldSources };
}

/** Manual edit of a list item — whatever its origin, it becomes the person's own data. */
export function markItemEdited(
  profile: CareerProfile,
  section: ListSectionKey,
  id: string,
  field: string,
  value: string | boolean | string[],
): CareerProfile {
  const items = profile[section] as unknown as Array<EditableItem & Record<string, unknown>>;
  const next = items.map((item) =>
    item.id === id ? { ...item, [field]: value, source: 'manual' as const, confirmed: true } : item,
  );
  return { ...profile, [section]: next } as unknown as CareerProfile;
}

function newItem(section: ListSectionKey): EditableItem & Record<string, unknown> {
  const id = newProfileItemId();
  const base = { id, source: 'manual' as const, confirmed: true };
  switch (section) {
    case 'experience':
      return {
        ...base,
        title: '',
        company: '',
        location: '',
        startDate: '',
        endDate: '',
        current: false,
        description: '',
      } satisfies ExperienceItem;
    case 'education':
      return { ...base, school: '', degree: '', startDate: '', endDate: '', description: '' } satisfies EducationItem;
    case 'skills':
      return { ...base, name: '' } satisfies SkillItem;
    case 'certifications':
      return { ...base, name: '', authority: '', issueDate: '', url: '' } satisfies CertificationItem;
    case 'projects':
      return { ...base, name: '', description: '', url: '', languages: [] } satisfies ProjectItem;
  }
}

export function addManualItem(profile: CareerProfile, section: ListSectionKey): CareerProfile {
  const items = profile[section] as unknown as Array<EditableItem & Record<string, unknown>>;
  return { ...profile, [section]: [...items, newItem(section)] } as unknown as CareerProfile;
}

export function removeItem(profile: CareerProfile, section: ListSectionKey, id: string): CareerProfile {
  const items = profile[section] as unknown as Array<EditableItem & Record<string, unknown>>;
  return { ...profile, [section]: items.filter((item) => item.id !== id) } as unknown as CareerProfile;
}

/**
 * Stable serialisation of everything a person can edit, used to detect unsaved
 * changes. Server-managed fields (timestamps, import history) are left out.
 */
export function editorSnapshot(profile: CareerProfile): string {
  const lists: Record<string, unknown> = {};
  for (const section of LIST_SECTION_KEYS) lists[section] = profile[section];
  const fieldSources: Record<string, unknown> = {};
  for (const key of Object.keys(profile.fieldSources).sort()) {
    fieldSources[key] = profile.fieldSources[key as BasicFieldKey];
  }
  return JSON.stringify({ basics: profile.basics, fieldSources, ...lists });
}

import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { SECTION_COPY } from '../../content/profile';
import {
  BASIC_FIELD_LABELS,
  sourceName,
  type BasicFieldKey,
  type CareerProfile,
  type ImportSelection,
  type ListSectionKey,
  type ProfileErrors,
  type ProfileSource,
} from '../../lib/profileTypes';
import { parseLanguagesInput } from '../../lib/profileValidation';
import { TextAreaField, TextField } from '../ui/Form';
import {
  AwardIcon,
  BriefcaseIcon,
  CheckIcon,
  FolderIcon,
  GraduationIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
} from '../ui/Icons';
import { ProvenanceBadge } from './ProvenanceBadge';
import styles from './ProfileForm.module.css';

type FormMode = 'manual' | 'review';

interface BasicMeta {
  placeholder: string;
  hint?: string;
  wide?: boolean;
  multiline?: boolean;
  inputMode?: 'text' | 'url';
  autoComplete?: string;
}

const BASIC_META: Record<BasicFieldKey, BasicMeta> = {
  fullName: { placeholder: 'e.g. Amara Okafor', autoComplete: 'name' },
  headline: { placeholder: 'e.g. Product designer focused on accessible fintech', wide: true },
  location: { placeholder: 'e.g. Bristol, United Kingdom' },
  website: { placeholder: 'https://your-site.com', hint: 'A portfolio, personal site or blog.', inputMode: 'url' },
  bio: {
    placeholder: 'A short professional summary in your own words.',
    wide: true,
    multiline: true,
  },
  linkedinUrl: { placeholder: 'https://www.linkedin.com/in/your-name', inputMode: 'url' },
  githubUsername: { placeholder: 'e.g. octocat', hint: 'Letters, numbers and single hyphens.' },
  avatarUrl: { placeholder: 'https://…', hint: 'A link to a square profile photo.', inputMode: 'url' },
};

const SECTION_ICONS: Record<ListSectionKey, typeof UserIcon> = {
  experience: BriefcaseIcon,
  education: GraduationIcon,
  skills: UserIcon,
  certifications: AwardIcon,
  projects: FolderIcon,
};

export interface ProfileFormProps {
  idPrefix: string;
  mode: FormMode;
  profile: CareerProfile;
  errors: ProfileErrors;
  selection?: ImportSelection;
  /** Basics offered by the import (review mode only). */
  fields?: readonly BasicFieldKey[];
  /** List sections offered by the import (review mode only). */
  sections?: readonly ListSectionKey[];
  /** Extra helper text under a basics field, e.g. a "replaces current value" note. */
  fieldNotes?: Partial<Record<BasicFieldKey, ReactNode>>;
  /** Notes per list item, e.g. "Already in your profile". */
  itemNotes?: Partial<Record<ListSectionKey, Record<string, ReactNode>>>;
  onBasicsChange: (key: BasicFieldKey, value: string) => void;
  onItemChange: (
    section: ListSectionKey,
    id: string,
    field: string,
    value: string | boolean | string[],
  ) => void;
  onAddItem: (section: ListSectionKey) => void;
  onRemoveItem: (section: ListSectionKey, id: string) => void;
  onToggleField: (key: BasicFieldKey, checked: boolean) => void;
  onToggleItem: (section: ListSectionKey, id: string, checked: boolean) => void;
  disabled?: boolean;
}

interface ItemShellProps {
  section: ListSectionKey;
  id: string;
  index: number;
  summary: string;
  included: boolean;
  note?: ReactNode;
  source: ProfileSource;
  confirmed: boolean;
  mode: FormMode;
  disabled?: boolean;
  onToggleItem: (section: ListSectionKey, id: string, checked: boolean) => void;
  onRemoveItem: (section: ListSectionKey, id: string) => void;
  children: ReactNode;
}

/** One editable card in a list section, shared by all five sections. */
function ItemShell({
  section,
  id,
  index,
  summary,
  included,
  note,
  source,
  confirmed,
  mode,
  disabled,
  onToggleItem,
  onRemoveItem,
  children,
}: ItemShellProps) {
  const review = mode === 'review';
  return (
    <li className={cx(styles.item, review && styles.itemReview, !included && styles.itemExcluded)}>
      <div className={styles.itemHead}>
        {review ? (
          <label className={styles.check}>
            <input
              type="checkbox"
              className={styles.checkInput}
              checked={included}
              onChange={(event) => onToggleItem(section, id, event.target.checked)}
              disabled={disabled}
              aria-label={`Include ${summary}`}
            />
            <span className={styles.checkBox} aria-hidden="true">
              <CheckIcon width={13} height={13} />
            </span>
            <span className={styles.checkText}>{included ? 'Include' : 'Skip'}</span>
          </label>
        ) : (
          <span className={styles.itemIndex} aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
        )}

        <div className={styles.itemHeadText}>
          <p className={styles.itemTitle}>{summary}</p>
          {review && !included ? (
            <p className={styles.itemSkip}>{note ?? 'Not included in this import.'}</p>
          ) : null}
        </div>

        <div className={styles.itemTags}>
          {review ? (
            <span className={styles.sourceTag}>From {sourceName(source)}</span>
          ) : (
            <>
              <ProvenanceBadge source={source} confirmed={confirmed} />
              <button
                type="button"
                className={styles.removeButton}
                onClick={() => onRemoveItem(section, id)}
                disabled={disabled}
                aria-label={`Remove ${summary}`}
              >
                <TrashIcon width={15} height={15} />
                <span>Remove</span>
              </button>
            </>
          )}
        </div>
      </div>

      {included ? (
        <div className={styles.itemBody}>
          {review && note ? <p className={styles.itemNote}>{note}</p> : null}
          {children}
        </div>
      ) : null}
    </li>
  );
}

/**
 * Input for a project's repository languages. Keeps the raw text locally so
 * typing a comma or a space between names is not swallowed by parsing, and
 * re-syncs when the value is changed from outside (Reset, save).
 */
function LanguagesField({
  id,
  value,
  error,
  disabled,
  onChange,
}: {
  id: string;
  value: string[];
  error?: string;
  disabled?: boolean;
  onChange: (next: string[]) => void;
}) {
  const joined = value.join(', ');
  const [text, setText] = useState(joined);
  const [lastJoined, setLastJoined] = useState(joined);

  // Adjust local state during render when the incoming value has changed from
  // outside (Reset, save) and differs from what the local text already parses to.
  if (joined !== lastJoined) {
    setLastJoined(joined);
    if (parseLanguagesInput(text).join(', ') !== joined) setText(joined);
  }

  return (
    <TextField
      id={id}
      label="Repository languages"
      optional
      value={text}
      error={error}
      hint="Comma-separated, like TypeScript, CSS. These describe the repository — they are not a skill level."
      placeholder="e.g. TypeScript, CSS"
      disabled={disabled}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        onChange(parseLanguagesInput(next));
      }}
    />
  );
}

/**
 * The full profile editor. In `manual` mode every field is editable and shows
 * its provenance. In `review` mode only what an import found is shown, each
 * field and item has an include checkbox, and excluded items collapse to a
 * single skipped line. Both modes are fully controlled by the page.
 */
export function ProfileForm({
  idPrefix,
  mode,
  profile,
  errors,
  selection,
  fields,
  sections,
  fieldNotes,
  itemNotes,
  onBasicsChange,
  onItemChange,
  onAddItem,
  onRemoveItem,
  onToggleField,
  onToggleItem,
  disabled,
}: ProfileFormProps) {
  const review = mode === 'review';
  const offeredFields = review ? (fields ?? []) : [];
  const offeredSections = review ? (sections ?? []) : (Object.keys(SECTION_COPY) as ListSectionKey[]);

  const basicKeys: BasicFieldKey[] = review
    ? offeredFields.filter((key) => profile.basics[key].trim().length > 0)
    : (Object.keys(BASIC_FIELD_LABELS) as BasicFieldKey[]);

  function renderBasicsField(key: BasicFieldKey) {
    const label = BASIC_FIELD_LABELS[key];
    const meta = BASIC_META[key];
    const id = `${idPrefix}-basic-${key}`;
    const error = errors.basics[key] ?? null;
    const included = !review || selection?.fields[key] === true;
    const value = profile.basics[key];
    const fieldMeta = profile.fieldSources[key];
    const note = fieldNotes?.[key];

    const control = meta.multiline ? (
      <TextAreaField
        id={id}
        label={label}
        rows={4}
        value={value}
        error={error}
        hint={meta.hint}
        placeholder={meta.placeholder}
        disabled={disabled}
        onChange={(event) => onBasicsChange(key, event.target.value)}
      />
    ) : (
      <TextField
        id={id}
        label={label}
        type="text"
        inputMode={meta.inputMode}
        autoComplete={meta.autoComplete ?? 'off'}
        value={value}
        error={error}
        hint={meta.hint}
        placeholder={meta.placeholder}
        disabled={disabled}
        onChange={(event) => onBasicsChange(key, event.target.value)}
      />
    );

    return (
      <div
        key={key}
        className={cx(
          styles.fieldRow,
          meta.wide && !review && styles.spanWide,
          review && styles.fieldRowReview,
          review && !included && styles.fieldRowExcluded,
        )}
      >
        {review ? (
          <div className={styles.fieldLead}>
            <label className={styles.check}>
              <input
                type="checkbox"
                className={styles.checkInput}
                checked={included}
                onChange={(event) => onToggleField(key, event.target.checked)}
                disabled={disabled}
                aria-label={`Include ${label}`}
              />
              <span className={styles.checkBox} aria-hidden="true">
                <CheckIcon width={13} height={13} />
              </span>
              <span className={styles.checkText}>{included ? 'Include' : 'Skip'}</span>
            </label>
          </div>
        ) : null}

        <div className={styles.fieldStack}>
          {control}
          {note ? <p className={styles.fieldNote}>{note}</p> : null}
          {!review && fieldMeta && value.trim() ? (
            <div className={styles.fieldMeta}>
              <ProvenanceBadge source={fieldMeta.source} confirmed={fieldMeta.confirmed} />
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  function renderSectionHead(section: ListSectionKey, count: number) {
    const copy = SECTION_COPY[section];
    const Icon = SECTION_ICONS[section];
    return (
      <div className={styles.sectionHead}>
        <h3 id={`${idPrefix}-${section}-heading`} className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <Icon width={17} height={17} />
          </span>
          {copy.title}
          {count > 0 ? <span className={styles.count}>{review ? `${count} found` : count}</span> : null}
        </h3>
        {!review ? (
          <button
            type="button"
            className={styles.addButton}
            onClick={() => onAddItem(section)}
            disabled={disabled}
          >
            <PlusIcon width={15} height={15} />
            {copy.addLabel}
          </button>
        ) : null}
      </div>
    );
  }

  function renderEmpty(section: ListSectionKey) {
    const copy = SECTION_COPY[section];
    return <p className={styles.emptyNote}>{review ? copy.reviewEmpty : copy.empty}</p>;
  }

  function renderExperience() {
    return (
      <section className={styles.section} aria-labelledby={`${idPrefix}-experience-heading`}>
        {renderSectionHead('experience', profile.experience.length)}
        {profile.experience.length === 0 ? (
          renderEmpty('experience')
        ) : (
          <ul className={styles.items}>
            {profile.experience.map((item, index) => {
              const base = `${idPrefix}-exp-${item.id}`;
              const itemErrors = errors.experience[item.id] ?? {};
              const summary =
                [item.title.trim(), item.company.trim()].filter(Boolean).join(' · ') || `Role ${index + 1}`;
              return (
                <ItemShell
                  key={item.id}
                  section="experience"
                  id={item.id}
                  index={index}
                  summary={summary}
                  included={!review || selection?.experience[item.id] === true}
                  note={itemNotes?.experience?.[item.id]}
                  source={item.source}
                  confirmed={item.confirmed}
                  mode={mode}
                  disabled={disabled}
                  onToggleItem={onToggleItem}
                  onRemoveItem={onRemoveItem}
                >
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-title`}
                      label="Job title"
                      value={item.title}
                      error={itemErrors.title}
                      placeholder="e.g. Product designer"
                      disabled={disabled}
                      onChange={(event) => onItemChange('experience', item.id, 'title', event.target.value)}
                    />
                    <TextField
                      id={`${base}-company`}
                      label="Company"
                      value={item.company}
                      error={itemErrors.company}
                      placeholder="e.g. Northwind Studio"
                      disabled={disabled}
                      onChange={(event) => onItemChange('experience', item.id, 'company', event.target.value)}
                    />
                  </div>
                  <div className={styles.rowDates}>
                    <TextField
                      id={`${base}-location`}
                      label="Location"
                      optional
                      value={item.location}
                      error={itemErrors.location}
                      placeholder="e.g. Remote"
                      disabled={disabled}
                      onChange={(event) => onItemChange('experience', item.id, 'location', event.target.value)}
                    />
                    <TextField
                      id={`${base}-start`}
                      label="Start date"
                      value={item.startDate}
                      error={itemErrors.startDate}
                      hint="YYYY or YYYY-MM"
                      placeholder="YYYY-MM"
                      inputMode="text"
                      disabled={disabled}
                      onChange={(event) => onItemChange('experience', item.id, 'startDate', event.target.value)}
                    />
                    <TextField
                      id={`${base}-end`}
                      label="End date"
                      value={item.current ? '' : item.endDate}
                      error={itemErrors.endDate}
                      placeholder="YYYY-MM"
                      inputMode="text"
                      disabled={disabled || item.current}
                      onChange={(event) => onItemChange('experience', item.id, 'endDate', event.target.value)}
                    />
                  </div>
                  <label className={styles.inlineCheck}>
                    <input
                      type="checkbox"
                      checked={item.current}
                      disabled={disabled}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        onItemChange('experience', item.id, 'current', checked);
                        if (checked) onItemChange('experience', item.id, 'endDate', '');
                      }}
                    />
                    <span>I currently work here</span>
                  </label>
                  <TextAreaField
                    id={`${base}-description`}
                    label="Description"
                    optional
                    rows={3}
                    value={item.description}
                    error={itemErrors.description}
                    placeholder="What you did and the outcome."
                    disabled={disabled}
                    onChange={(event) => onItemChange('experience', item.id, 'description', event.target.value)}
                  />
                </ItemShell>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  function renderEducation() {
    return (
      <section className={styles.section} aria-labelledby={`${idPrefix}-education-heading`}>
        {renderSectionHead('education', profile.education.length)}
        {profile.education.length === 0 ? (
          renderEmpty('education')
        ) : (
          <ul className={styles.items}>
            {profile.education.map((item, index) => {
              const base = `${idPrefix}-edu-${item.id}`;
              const itemErrors = errors.education[item.id] ?? {};
              const summary =
                [item.school.trim(), item.degree.trim()].filter(Boolean).join(' · ') ||
                `Qualification ${index + 1}`;
              return (
                <ItemShell
                  key={item.id}
                  section="education"
                  id={item.id}
                  index={index}
                  summary={summary}
                  included={!review || selection?.education[item.id] === true}
                  note={itemNotes?.education?.[item.id]}
                  source={item.source}
                  confirmed={item.confirmed}
                  mode={mode}
                  disabled={disabled}
                  onToggleItem={onToggleItem}
                  onRemoveItem={onRemoveItem}
                >
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-school`}
                      label="School or institution"
                      value={item.school}
                      error={itemErrors.school}
                      placeholder="e.g. University of Leeds"
                      disabled={disabled}
                      onChange={(event) => onItemChange('education', item.id, 'school', event.target.value)}
                    />
                    <TextField
                      id={`${base}-degree`}
                      label="Qualification"
                      optional
                      value={item.degree}
                      error={itemErrors.degree}
                      placeholder="e.g. BSc (Hons), Computer Science"
                      disabled={disabled}
                      onChange={(event) => onItemChange('education', item.id, 'degree', event.target.value)}
                    />
                  </div>
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-start`}
                      label="Start date"
                      value={item.startDate}
                      error={itemErrors.startDate}
                      hint="YYYY or YYYY-MM"
                      placeholder="YYYY-MM"
                      disabled={disabled}
                      onChange={(event) => onItemChange('education', item.id, 'startDate', event.target.value)}
                    />
                    <TextField
                      id={`${base}-end`}
                      label="End date"
                      value={item.endDate}
                      error={itemErrors.endDate}
                      placeholder="YYYY-MM"
                      disabled={disabled}
                      onChange={(event) => onItemChange('education', item.id, 'endDate', event.target.value)}
                    />
                  </div>
                  <TextAreaField
                    id={`${base}-description`}
                    label="Notes"
                    optional
                    rows={2}
                    value={item.description}
                    error={itemErrors.description}
                    placeholder="Activities, honours or anything worth remembering."
                    disabled={disabled}
                    onChange={(event) => onItemChange('education', item.id, 'description', event.target.value)}
                  />
                </ItemShell>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  function renderSkills() {
    return (
      <section className={styles.section} aria-labelledby={`${idPrefix}-skills-heading`}>
        {renderSectionHead('skills', profile.skills.length)}
        {profile.skills.length === 0 ? (
          renderEmpty('skills')
        ) : (
          <ul className={styles.items}>
            {profile.skills.map((item, index) => {
              const base = `${idPrefix}-skill-${item.id}`;
              const itemErrors = errors.skills[item.id] ?? {};
              const summary = item.name.trim() || `Skill ${index + 1}`;
              return (
                <ItemShell
                  key={item.id}
                  section="skills"
                  id={item.id}
                  index={index}
                  summary={summary}
                  included={!review || selection?.skills[item.id] === true}
                  note={itemNotes?.skills?.[item.id]}
                  source={item.source}
                  confirmed={item.confirmed}
                  mode={mode}
                  disabled={disabled}
                  onToggleItem={onToggleItem}
                  onRemoveItem={onRemoveItem}
                >
                  <div className={styles.skillField}>
                    <TextField
                      id={`${base}-name`}
                      label="Skill"
                      value={item.name}
                      error={itemErrors.name}
                      placeholder="e.g. TypeScript"
                      disabled={disabled}
                      onChange={(event) => onItemChange('skills', item.id, 'name', event.target.value)}
                    />
                  </div>
                </ItemShell>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  function renderCertifications() {
    return (
      <section className={styles.section} aria-labelledby={`${idPrefix}-certifications-heading`}>
        {renderSectionHead('certifications', profile.certifications.length)}
        {profile.certifications.length === 0 ? (
          renderEmpty('certifications')
        ) : (
          <ul className={styles.items}>
            {profile.certifications.map((item, index) => {
              const base = `${idPrefix}-cert-${item.id}`;
              const itemErrors = errors.certifications[item.id] ?? {};
              const summary = item.name.trim() || `Certification ${index + 1}`;
              return (
                <ItemShell
                  key={item.id}
                  section="certifications"
                  id={item.id}
                  index={index}
                  summary={summary}
                  included={!review || selection?.certifications[item.id] === true}
                  note={itemNotes?.certifications?.[item.id]}
                  source={item.source}
                  confirmed={item.confirmed}
                  mode={mode}
                  disabled={disabled}
                  onToggleItem={onToggleItem}
                  onRemoveItem={onRemoveItem}
                >
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-name`}
                      label="Certification name"
                      value={item.name}
                      error={itemErrors.name}
                      placeholder="e.g. AWS Certified Cloud Practitioner"
                      disabled={disabled}
                      onChange={(event) => onItemChange('certifications', item.id, 'name', event.target.value)}
                    />
                    <TextField
                      id={`${base}-authority`}
                      label="Issuing organisation"
                      optional
                      value={item.authority}
                      error={itemErrors.authority}
                      placeholder="e.g. Amazon Web Services"
                      disabled={disabled}
                      onChange={(event) => onItemChange('certifications', item.id, 'authority', event.target.value)}
                    />
                  </div>
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-date`}
                      label="Issue date"
                      optional
                      value={item.issueDate}
                      error={itemErrors.issueDate}
                      hint="YYYY or YYYY-MM"
                      placeholder="YYYY-MM"
                      disabled={disabled}
                      onChange={(event) => onItemChange('certifications', item.id, 'issueDate', event.target.value)}
                    />
                    <TextField
                      id={`${base}-url`}
                      label="Credential URL"
                      optional
                      type="text"
                      inputMode="url"
                      value={item.url}
                      error={itemErrors.url}
                      placeholder="https://…"
                      disabled={disabled}
                      onChange={(event) => onItemChange('certifications', item.id, 'url', event.target.value)}
                    />
                  </div>
                </ItemShell>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  function renderProjects() {
    return (
      <section className={styles.section} aria-labelledby={`${idPrefix}-projects-heading`}>
        {renderSectionHead('projects', profile.projects.length)}
        {profile.projects.length === 0 ? (
          renderEmpty('projects')
        ) : (
          <ul className={styles.items}>
            {profile.projects.map((item, index) => {
              const base = `${idPrefix}-project-${item.id}`;
              const itemErrors = errors.projects[item.id] ?? {};
              const summary = item.name.trim() || `Project ${index + 1}`;
              return (
                <ItemShell
                  key={item.id}
                  section="projects"
                  id={item.id}
                  index={index}
                  summary={summary}
                  included={!review || selection?.projects[item.id] === true}
                  note={itemNotes?.projects?.[item.id]}
                  source={item.source}
                  confirmed={item.confirmed}
                  mode={mode}
                  disabled={disabled}
                  onToggleItem={onToggleItem}
                  onRemoveItem={onRemoveItem}
                >
                  <div className={styles.row2}>
                    <TextField
                      id={`${base}-name`}
                      label="Project name"
                      value={item.name}
                      error={itemErrors.name}
                      placeholder="e.g. Trailhead"
                      disabled={disabled}
                      onChange={(event) => onItemChange('projects', item.id, 'name', event.target.value)}
                    />
                    <TextField
                      id={`${base}-url`}
                      label="Project URL"
                      optional
                      type="text"
                      inputMode="url"
                      value={item.url}
                      error={itemErrors.url}
                      placeholder="https://github.com/you/project"
                      disabled={disabled}
                      onChange={(event) => onItemChange('projects', item.id, 'url', event.target.value)}
                    />
                  </div>
                  <TextAreaField
                    id={`${base}-description`}
                    label="Description"
                    optional
                    rows={2}
                    value={item.description}
                    error={itemErrors.description}
                    placeholder="What it is and what you built it with."
                    disabled={disabled}
                    onChange={(event) => onItemChange('projects', item.id, 'description', event.target.value)}
                  />
                  <LanguagesField
                    id={`${base}-languages`}
                    value={item.languages}
                    error={itemErrors.languages}
                    disabled={disabled}
                    onChange={(next) => onItemChange('projects', item.id, 'languages', next)}
                  />
                </ItemShell>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  return (
    <div className={styles.form}>
      {basicKeys.length > 0 ? (
        <section className={styles.section} aria-labelledby={`${idPrefix}-basics-heading`}>
          <div className={styles.sectionHead}>
            <h3 id={`${idPrefix}-basics-heading`} className={styles.sectionTitle}>
              <span className={styles.sectionIcon} aria-hidden="true">
                <UserIcon width={17} height={17} />
              </span>
              {review ? 'Profile basics' : 'Basics'}
            </h3>
          </div>
          {review ? (
            <p className={styles.sectionHint}>
              Tick what you want to keep. You can correct any value before saving; anything you
              leave unticked stays as it is in your profile.
            </p>
          ) : null}
          <div className={cx(styles.basicsGrid, review && styles.basicsGridReview)}>
            {basicKeys.map((key) => renderBasicsField(key))}
          </div>
        </section>
      ) : null}

      {offeredSections.map((section) => {
        switch (section) {
          case 'experience':
            return <div key={section}>{renderExperience()}</div>;
          case 'education':
            return <div key={section}>{renderEducation()}</div>;
          case 'skills':
            return <div key={section}>{renderSkills()}</div>;
          case 'certifications':
            return <div key={section}>{renderCertifications()}</div>;
          case 'projects':
            return <div key={section}>{renderProjects()}</div>;
        }
      })}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  addEntry,
  addSection,
  applyWritingSuggestion,
  collectWritingSuggestions,
  improveWriting,
  moveEntry,
  moveSection,
  removeEntry,
  removeSection,
  updateEntry,
  updateSection,
} from '../../lib/resumeDocument';
import {
  ENTRY_SECTION_TYPES,
  RESUME_SECTION_LABELS,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeSection,
  type ResumeSectionType,
} from '../../lib/resumeTypes';
import { cx } from '../../lib/cx';
import styles from './ResumeDocumentEditor.module.css';

function Field({
  label,
  value,
  onChange,
  placeholder,
  full,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  full?: boolean;
}) {
  return (
    <label className={cx(styles.field, full && styles.fieldFull)}>
      <span className={styles.fieldLabel}>{label}</span>
      <input
        className={styles.input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  onImprove,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  onImprove?: () => void;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabelRow}>
        <span className={styles.fieldLabel}>{label}</span>
        {onImprove ? (
          <button type="button" className={styles.improveButton} onClick={onImprove}>
            Improve
          </button>
        ) : null}
      </span>
      <textarea
        className={styles.textarea}
        value={value}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function TagInput({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  function commit() {
    const parts = draft
      .split(/[,\n]/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length) {
      const existing = new Set(tags.map((tag) => tag.toLowerCase()));
      const next = [...tags];
      for (const part of parts) {
        if (!existing.has(part.toLowerCase())) {
          existing.add(part.toLowerCase());
          next.push(part);
        }
      }
      onChange(next);
    }
    setDraft('');
  }

  return (
    <div className={styles.tagEditor}>
      {tags.length > 0 ? (
        <ul className={styles.tagList}>
          {tags.map((tag, index) => (
            <li key={`${tag}-${index}`}>
              <span>{tag}</span>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => onChange(tags.filter((_, tagIndex) => tagIndex !== index))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className={styles.tagEntry}>
        <input
          className={styles.input}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              commit();
            }
          }}
          onBlur={commit}
          placeholder="Add a skill and press Enter"
          aria-label="Add a skill"
        />
        <button type="button" className="btn btn--secondary btn--sm" onClick={commit}>
          Add
        </button>
      </div>
    </div>
  );
}

function EntryEditor({
  entry,
  index,
  total,
  onChange,
  onRemove,
  onMove,
}: {
  entry: ResumeEntry;
  index: number;
  total: number;
  onChange: (update: Partial<ResumeEntry>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className={styles.entryCard}>
      <div className={styles.entryTools}>
        <span className={styles.entryLabel}>Entry {index + 1}</span>
        <div className={styles.toolButtons}>
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move entry up">
            ↑
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="Move entry down"
          >
            ↓
          </button>
          <button type="button" className={styles.dangerButton} onClick={onRemove} aria-label="Remove entry">
            Remove
          </button>
        </div>
      </div>

      <div className={styles.fieldGrid}>
        <Field label="Title" value={entry.title} onChange={(title) => onChange({ title })} />
        <Field
          label="Organisation"
          value={entry.subtitle}
          onChange={(subtitle) => onChange({ subtitle })}
        />
        <Field label="Location" value={entry.location} onChange={(location) => onChange({ location })} />
        <Field label="Dates" value={entry.date} onChange={(date) => onChange({ date })} />
        <Field label="Link" value={entry.url} onChange={(url) => onChange({ url })} full />
      </div>

      <TextArea
        label="Summary"
        value={entry.summary}
        rows={2}
        onChange={(summary) => onChange({ summary })}
        onImprove={() => onChange({ summary: improveWriting(entry.summary) })}
        placeholder="Optional context for this entry"
      />

      <div className={styles.bulletBlock}>
        <div className={styles.bulletHead}>
          <span className={styles.fieldLabel}>Bullet points</span>
          <button
            type="button"
            className={styles.improveButton}
            onClick={() => onChange({ bullets: [...entry.bullets, ''] })}
          >
            Add bullet
          </button>
        </div>
        {entry.bullets.length === 0 ? (
          <p className={styles.muted}>No bullets yet. Add one line for each concrete thing you did.</p>
        ) : (
          <ul className={styles.bullets}>
            {entry.bullets.map((bullet, bulletIndex) => (
              <li key={`${entry.id}-bullet-${bulletIndex}`} className={styles.bulletRow}>
                <textarea
                  className={styles.textarea}
                  value={bullet}
                  rows={2}
                  aria-label={`Bullet ${bulletIndex + 1}`}
                  onChange={(event) =>
                    onChange({
                      bullets: entry.bullets.map((item, index) =>
                        index === bulletIndex ? event.target.value : item,
                      ),
                    })
                  }
                />
                <div className={styles.bulletTools}>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        bullets: entry.bullets.map((item, index) =>
                          index === bulletIndex ? improveWriting(item) : item,
                        ),
                      })
                    }
                  >
                    Improve
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove bullet ${bulletIndex + 1}`}
                    onClick={() =>
                      onChange({ bullets: entry.bullets.filter((_, index) => index !== bulletIndex) })
                    }
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SectionCard({
  section,
  index,
  total,
  document,
  onChange,
}: {
  section: ResumeSection;
  index: number;
  total: number;
  document: ResumeDocument;
  onChange: (next: ResumeDocument) => void;
}) {
  const hasEntries = ENTRY_SECTION_TYPES.includes(section.type);
  const isText = section.type === 'summary' || section.type === 'custom';

  return (
    <article className={cx(styles.sectionCard, !section.visible && styles.sectionHidden)}>
      <header className={styles.sectionHead}>
        <div className={styles.sectionTitleRow}>
          <span className={styles.sectionIndex}>{String(index + 1).padStart(2, '0')}</span>
          <input
            className={styles.sectionTitleInput}
            value={section.title}
            aria-label="Section title"
            onChange={(event) => onChange(updateSection(document, section.id, { title: event.target.value }))}
          />
        </div>
        <div className={styles.sectionTools}>
          <label className={styles.visibility}>
            <input
              type="checkbox"
              checked={section.visible}
              onChange={(event) =>
                onChange(updateSection(document, section.id, { visible: event.target.checked }))
              }
            />
            <span>Show</span>
          </label>
          <button
            type="button"
            onClick={() => onChange(moveSection(document, section.id, -1))}
            disabled={index === 0}
            aria-label="Move section up"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => onChange(moveSection(document, section.id, 1))}
            disabled={index === total - 1}
            aria-label="Move section down"
          >
            ↓
          </button>
          <button
            type="button"
            className={styles.dangerButton}
            onClick={() => onChange(removeSection(document, section.id))}
          >
            Remove
          </button>
        </div>
      </header>

      {isText ? (
        <TextArea
          label="Section text"
          value={section.text}
          rows={section.type === 'summary' ? 4 : 3}
          onChange={(text) => onChange(updateSection(document, section.id, { text }))}
          onImprove={() => onChange(updateSection(document, section.id, { text: improveWriting(section.text) }))}
          placeholder={
            section.type === 'summary'
              ? 'A short professional summary based only on what you have actually done.'
              : 'Write the content for this section.'
          }
        />
      ) : null}

      {section.type === 'skills' ? (
        <TagInput
          tags={section.tags}
          onChange={(tags) => onChange(updateSection(document, section.id, { tags }))}
        />
      ) : null}

      {hasEntries ? (
        <div className={styles.entries}>
          {section.entries.map((entry, entryIndex) => (
            <EntryEditor
              key={entry.id}
              entry={entry}
              index={entryIndex}
              total={section.entries.length}
              onChange={(update) => onChange(updateEntry(document, section.id, entry.id, update))}
              onRemove={() => onChange(removeEntry(document, section.id, entry.id))}
              onMove={(direction) => onChange(moveEntry(document, section.id, entry.id, direction))}
            />
          ))}
          <button
            type="button"
            className={cx('btn btn--secondary btn--sm', styles.addEntry)}
            onClick={() => onChange(addEntry(document, section.id))}
          >
            Add entry
          </button>
        </div>
      ) : null}
    </article>
  );
}

function Suggestions({
  document,
  onChange,
}: {
  document: ResumeDocument;
  onChange: (next: ResumeDocument) => void;
}) {
  const suggestions = useMemo(() => collectWritingSuggestions(document), [document]);
  if (suggestions.length === 0) return null;

  return (
    <section className={styles.suggestions} aria-labelledby="writing-suggestions">
      <div className={styles.suggestionHead}>
        <div>
          <h3 id="writing-suggestions" className={styles.suggestionTitle}>
            Writing suggestions
          </h3>
          <p className={styles.suggestionNote}>
            Copy-editing only: tighter phrasing, no filler and consistent punctuation. It never adds
            claims, numbers or responsibilities.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() =>
            onChange(suggestions.reduce((next, item) => applyWritingSuggestion(next, item), document))
          }
        >
          Apply all
        </button>
      </div>
      <ul className={styles.suggestionList}>
        {suggestions.map((item) => (
          <li key={item.id} className={styles.suggestionItem}>
            <div className={styles.suggestionCopy}>
              <p className={styles.suggestionLabel}>{item.label}</p>
              <p className={styles.suggestionBefore}>{item.before}</p>
              <p className={styles.suggestionAfter}>{item.after}</p>
            </div>
            <button
              type="button"
              className={styles.improveButton}
              onClick={() => onChange(applyWritingSuggestion(document, item))}
            >
              Apply
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ResumeDocumentEditor({
  document,
  onChange,
}: {
  document: ResumeDocument;
  onChange: (next: ResumeDocument) => void;
}) {
  const [newType, setNewType] = useState<ResumeSectionType>('custom');
  const available = (Object.keys(RESUME_SECTION_LABELS) as ResumeSectionType[]).filter(
    (type) => type === 'custom' || !document.sections.some((section) => section.type === type),
  );

  return (
    <div className={styles.editor}>
      <section className={styles.block} aria-labelledby="contact-heading">
        <div className={styles.blockHead}>
          <h2 id="contact-heading" className={styles.blockTitle}>
            Contact information
          </h2>
          <p className={styles.blockNote}>Only these details appear at the top of the resume.</p>
        </div>
        <div className={styles.fieldGrid}>
          <Field
            label="Full name"
            value={document.contact.fullName}
            onChange={(fullName) => onChange({ ...document, contact: { ...document.contact, fullName } })}
          />
          <Field
            label="Headline"
            value={document.contact.headline}
            onChange={(headline) => onChange({ ...document, contact: { ...document.contact, headline } })}
          />
          <Field
            label="Email"
            value={document.contact.email}
            onChange={(email) => onChange({ ...document, contact: { ...document.contact, email } })}
          />
          <Field
            label="Phone"
            value={document.contact.phone}
            onChange={(phone) => onChange({ ...document, contact: { ...document.contact, phone } })}
          />
          <Field
            label="Location"
            value={document.contact.location}
            onChange={(location) => onChange({ ...document, contact: { ...document.contact, location } })}
          />
          <Field
            label="Website"
            value={document.contact.website}
            onChange={(website) => onChange({ ...document, contact: { ...document.contact, website } })}
          />
          <Field
            label="LinkedIn"
            value={document.contact.linkedin}
            onChange={(linkedin) => onChange({ ...document, contact: { ...document.contact, linkedin } })}
          />
          <Field
            label="GitHub"
            value={document.contact.github}
            onChange={(github) => onChange({ ...document, contact: { ...document.contact, github } })}
          />
        </div>
      </section>

      <Suggestions document={document} onChange={onChange} />

      <div className={styles.sectionList}>
        {document.sections.map((section, index) => (
          <SectionCard
            key={section.id}
            section={section}
            index={index}
            total={document.sections.length}
            document={document}
            onChange={onChange}
          />
        ))}
      </div>

      <div className={styles.addSection}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Add a section</span>
          <select
            className={styles.input}
            value={newType}
            onChange={(event) => setNewType(event.target.value as ResumeSectionType)}
          >
            {available.map((type) => (
              <option key={type} value={type}>
                {RESUME_SECTION_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={available.length === 0}
          onClick={() => {
            onChange(addSection(document, newType));
            setNewType('custom');
          }}
        >
          Add section
        </button>
      </div>
    </div>
  );
}

import type { Ref } from 'react';
import type { TemplateId } from '../../content/landing';
import { cx } from '../../lib/cx';
import type { ResumeDocument, ResumeEntry, ResumeSection } from '../../lib/resumeTypes';
import styles from './ResumePreview.module.css';

function toHref(value: string, kind: 'url' | 'email' | 'phone' = 'url'): string {
  const clean = value.trim();
  if (!clean) return '';
  if (kind === 'email') return `mailto:${clean}`;
  if (kind === 'phone') return `tel:${clean.replace(/[^\d+]/g, '')}`;
  return /^[a-z][a-z0-9+.-]*:/i.test(clean) ? clean : `https://${clean}`;
}

function ContactItem({ value, kind }: { value: string; kind?: 'url' | 'email' | 'phone' }) {
  if (!value.trim()) return null;
  if (!kind) return <li>{value}</li>;
  return (
    <li>
      <a href={toHref(value, kind)} target={kind === 'url' ? '_blank' : undefined} rel="noreferrer">
        {value}
      </a>
    </li>
  );
}

function EntryBlock({ entry }: { entry: ResumeEntry }) {
  return (
    <li className={styles.entry}>
      <div className={styles.entryHead}>
        <div className={styles.entryTitleBlock}>
          {entry.title ? <p className={styles.entryTitle}>{entry.title}</p> : null}
          {entry.subtitle ? <p className={styles.entrySubtitle}>{entry.subtitle}</p> : null}
        </div>
        <div className={styles.entryMeta}>
          {entry.location ? <span>{entry.location}</span> : null}
          {entry.date ? <span>{entry.date}</span> : null}
        </div>
      </div>
      {entry.summary ? <p className={styles.entrySummary}>{entry.summary}</p> : null}
      {entry.bullets.length > 0 ? (
        <ul className={styles.bullets}>
          {entry.bullets
            .filter((bullet) => bullet.trim())
            .map((bullet, index) => (
              <li key={`${entry.id}-bullet-${index}`}>{bullet}</li>
            ))}
        </ul>
      ) : null}
      {entry.url ? (
        <p className={styles.entryLink}>
          <a href={toHref(entry.url)} target="_blank" rel="noreferrer">
            {entry.url.replace(/^https?:\/\//i, '')}
          </a>
        </p>
      ) : null}
    </li>
  );
}

function SectionBlock({ section }: { section: ResumeSection }) {
  if (!section.visible) return null;
  const hasText = section.text.trim().length > 0;
  const hasTags = section.tags.length > 0;
  const hasEntries = section.entries.length > 0;
  if (!hasText && !hasTags && !hasEntries) return null;

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{section.title}</h2>
      {hasText ? <p className={styles.sectionText}>{section.text}</p> : null}
      {hasTags ? (
        <ul className={styles.tags}>
          {section.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      ) : null}
      {hasEntries ? (
        <ul className={styles.entries}>
          {section.entries.map((entry) => (
            <EntryBlock key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

interface ResumePreviewProps {
  document: ResumeDocument;
  templateId: TemplateId;
  paperRef?: Ref<HTMLElement>;
}

/**
 * Live A4-shaped preview. The five templates share the same document and
 * differ in typography, hierarchy and (for the technical template) a sidebar.
 */
export function ResumePreview({ document, templateId, paperRef }: ResumePreviewProps) {
  const { contact, sections } = document;
  const sidebarTypes = new Set<ResumeSection['type']>([
    'skills',
    'education',
    'certifications',
    'achievements',
  ]);
  const isColumn = templateId === 'column';
  const sidebar = isColumn ? sections.filter((section) => sidebarTypes.has(section.type)) : [];
  const main = isColumn ? sections.filter((section) => !sidebarTypes.has(section.type)) : sections;

  const contactItems = [
    { value: contact.email, kind: 'email' as const },
    { value: contact.phone, kind: 'phone' as const },
    { value: contact.location },
    { value: contact.website, kind: 'url' as const },
    { value: contact.linkedin, kind: 'url' as const },
    { value: contact.github, kind: 'url' as const },
  ].filter((item) => item.value.trim());

  return (
    <article
      ref={paperRef}
      className={cx(styles.paper, styles[templateId])}
      aria-label="Resume preview"
    >
      <header className={styles.header}>
        <div className={styles.nameBlock}>
          <h1 className={cx(styles.name, !contact.fullName.trim() && styles.placeholder)}>
            {contact.fullName.trim() || 'Your name'}
          </h1>
          {contact.headline ? <p className={styles.headline}>{contact.headline}</p> : null}
        </div>
        {contactItems.length > 0 ? (
          <ul className={styles.contact}>
            {contactItems.map((item, index) => (
              <ContactItem key={`${item.value}-${index}`} value={item.value} kind={item.kind} />
            ))}
          </ul>
        ) : null}
      </header>

      {isColumn ? (
        <div className={styles.columnLayout}>
          <aside className={styles.sidebar}>
            {sidebar.map((section) => (
              <SectionBlock key={section.id} section={section} />
            ))}
          </aside>
          <div className={styles.mainColumn}>
            {main.map((section) => (
              <SectionBlock key={section.id} section={section} />
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.body}>
          {sections.map((section) => (
            <SectionBlock key={section.id} section={section} />
          ))}
        </div>
      )}
    </article>
  );
}

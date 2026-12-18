import type { TemplateId } from '../../content/landing';
import { SAMPLE_PROFILE } from '../../data/sampleProfile';
import { cx } from '../../lib/cx';
import styles from './TemplatePreview.module.css';

interface TemplatePreviewProps {
  templateId: TemplateId;
  className?: string;
}

interface VariantProps {
  className?: string;
}

const profile = SAMPLE_PROFILE;
const nameParts = profile.name.split(' ');
const firstName = nameParts[0] ?? profile.name;
const lastName = nameParts.slice(1).join(' ');

function Bullets({ items, className }: { items: readonly string[]; className: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function LedgerTemplate({ className }: VariantProps) {
  const { education } = profile;
  return (
    <article className={cx(styles.page, styles.ledger, className)} aria-hidden="true">
      <header className={styles.ledgerHeader}>
        <p className={styles.ledgerName}>{profile.name}</p>
        <p className={styles.ledgerRole}>{profile.role}</p>
        <p className={styles.ledgerContact}>
          <span>{profile.location}</span>
          <span>{profile.email}</span>
          <span>{profile.website}</span>
        </p>
      </header>

      <div className={styles.ledgerBody}>
        <section>
          <h3 className={styles.ledgerHeading}>Profile</h3>
          <p className={styles.ledgerText}>{profile.summary}</p>
        </section>

        <section>
          <h3 className={styles.ledgerHeading}>Experience</h3>
          {profile.experience.map((job) => (
            <div className={styles.ledgerJob} key={job.company}>
              <div className={styles.ledgerJobHead}>
                <p className={styles.ledgerJobTitle}>
                  <strong>{job.role}</strong>
                  <span>{job.company}</span>
                </p>
                <p className={styles.ledgerJobMeta}>{job.period}</p>
              </div>
              <Bullets items={job.bullets} className={styles.ledgerBullets} />
            </div>
          ))}
        </section>

        <section>
          <h3 className={styles.ledgerHeading}>Selected Projects</h3>
          <div className={styles.ledgerProjects}>
            {profile.projects.map((project) => (
              <div className={styles.ledgerProject} key={project.name}>
                <p className={styles.ledgerProjectHead}>
                  <strong>{project.name}</strong>
                  <span>{project.meta}</span>
                </p>
                <p className={styles.ledgerSmall}>{project.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <div className={styles.ledgerLower}>
          <section>
            <h3 className={styles.ledgerHeading}>Education</h3>
            <p className={styles.ledgerSmall}>
              <strong>{education.degree}</strong>
              <br />
              {education.school} · {education.period}
            </p>
          </section>
          <section>
            <h3 className={styles.ledgerHeading}>Skills</h3>
            <p className={styles.ledgerSmall}>{profile.skills.join(' · ')}</p>
          </section>
        </div>
      </div>

      <footer className={styles.ledgerFooter}>
        <span>{profile.website}</span>
        <span>Curriculum vitae · 1 / 1</span>
      </footer>
    </article>
  );
}

function ColumnTemplate({ className }: VariantProps) {
  const { education } = profile;
  return (
    <article className={cx(styles.page, styles.column, className)} aria-hidden="true">
      <aside className={styles.columnAside}>
        <div>
          <p className={styles.columnMonogram}>AO</p>
          <p className={styles.columnName}>{profile.name}</p>
          <p className={styles.columnRole}>{profile.role}</p>
        </div>

        <div className={styles.columnGroup}>
          <h3>Contact</h3>
          <p>{profile.email}</p>
          <p>{profile.website}</p>
          <p>{profile.location}</p>
        </div>

        <div className={styles.columnGroup}>
          <h3>Skills</h3>
          <ul className={styles.columnSkills}>
            {profile.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </div>

        <div className={styles.columnGroup}>
          <h3>Education</h3>
          <p className={styles.columnStrong}>{education.degree}</p>
          <p>{education.school}</p>
          <p>{education.period}</p>
        </div>
      </aside>

      <div className={styles.columnMain}>
        <section className={styles.columnSection}>
          <h3 className={styles.columnHeading}>Profile</h3>
          <p className={styles.columnText}>{profile.summary}</p>
        </section>

        <section className={styles.columnSection}>
          <h3 className={styles.columnHeading}>Experience</h3>
          {profile.experience.map((job) => (
            <div className={styles.columnJob} key={job.company}>
              <p className={styles.columnJobPeriod}>{job.period}</p>
              <p className={styles.columnJobRole}>{job.role}</p>
              <p className={styles.columnJobCompany}>
                {job.company} · {job.location}
              </p>
              <Bullets items={job.bullets} className={styles.columnBullets} />
            </div>
          ))}
        </section>

        <section className={styles.columnSection}>
          <h3 className={styles.columnHeading}>Selected Projects</h3>
          {profile.projects.map((project) => (
            <div className={styles.columnProject} key={project.name}>
              <p className={styles.columnJobRole}>{project.name}</p>
              <p className={styles.columnJobCompany}>{project.meta}</p>
              <p className={styles.columnProjectText}>{project.detail}</p>
            </div>
          ))}
        </section>
      </div>
    </article>
  );
}

function EditorialTemplate({ className }: VariantProps) {
  const { education } = profile;
  return (
    <article className={cx(styles.page, styles.editorial, className)} aria-hidden="true">
      <header className={styles.edHeader}>
        <p className={styles.edKicker}>Curriculum vitae — {profile.location}</p>
        <p className={styles.edName}>
          <span>{firstName}</span>
          <span className={styles.edNameLast}>{lastName}</span>
        </p>
      </header>

      <div className={styles.edMetaRow}>
        <p className={styles.edRole}>{profile.role}</p>
        <p className={styles.edContact}>
          {profile.email} · {profile.website}
        </p>
      </div>

      <div className={styles.edBody}>
        <aside className={styles.edAside}>
          <section>
            <h3>Profile</h3>
            <p>{profile.summary}</p>
          </section>
          <section>
            <h3>Skills</h3>
            <p>{profile.skills.join(', ')}.</p>
          </section>
          <section>
            <h3>Education</h3>
            <p>
              {education.degree}
              <br />
              {education.school} · {education.period}
            </p>
          </section>
        </aside>

        <div className={styles.edMain}>
          <h3>Experience</h3>
          {profile.experience.map((job) => (
            <div className={styles.edJob} key={job.company}>
              <p className={styles.edJobRole}>{job.role}</p>
              <p className={styles.edJobMeta}>
                {job.company} · {job.period}
              </p>
              <Bullets items={job.bullets} className={styles.edBullets} />
            </div>
          ))}
          <h3 className={styles.edProjectsTitle}>Selected projects</h3>
          <div className={styles.edProjects}>
            {profile.projects.map((project) => (
              <p className={styles.edProject} key={project.name}>
                <strong>{project.name}</strong>
                <span>{project.meta}</span>
                {project.detail}
              </p>
            ))}
          </div>
          <div className={styles.edPull}>
            <p>“Clear systems, calmer teams, software people actually want to use.”</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function GridTemplate({ className }: VariantProps) {
  const { education } = profile;
  return (
    <article className={cx(styles.page, styles.grid, className)} aria-hidden="true">
      <header className={styles.grHeader}>
        <div>
          <p className={styles.grKicker}>Resume · 2026</p>
          <p className={styles.grName}>{profile.name}</p>
          <p className={styles.grRole}>{profile.role}</p>
        </div>
        <div className={styles.grContact}>
          <p>
            <span>Email</span>
            {profile.email}
          </p>
          <p>
            <span>Web</span>
            {profile.website}
          </p>
          <p>
            <span>Base</span>
            {profile.location}
          </p>
        </div>
      </header>

      <div className={styles.grRows}>
        <section className={styles.grRow}>
          <h3>Profile</h3>
          <p>{profile.summary}</p>
        </section>

        <section className={styles.grRow}>
          <h3>Experience</h3>
          <div className={styles.grStack}>
            {profile.experience.map((job) => (
              <div className={styles.grJob} key={job.company}>
                <div className={styles.grJobHead}>
                  <p className={styles.grJobRole}>{job.role}</p>
                  <p className={styles.grJobPeriod}>{job.period}</p>
                </div>
                <p className={styles.grJobCompany}>
                  {job.company} · {job.location}
                </p>
                <Bullets items={job.bullets} className={styles.grBullets} />
              </div>
            ))}
          </div>
        </section>

        <section className={styles.grRow}>
          <h3>Projects</h3>
          <div className={styles.grProjects}>
            {profile.projects.map((project) => (
              <div key={project.name}>
                <p className={styles.grProjectName}>
                  {project.name}
                  <span>{project.meta}</span>
                </p>
                <p className={styles.grProjectText}>{project.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.grRow}>
          <h3>Skills</h3>
          <ul className={styles.grSkills}>
            {profile.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </section>

        <section className={styles.grRow}>
          <h3>Education</h3>
          <p className={styles.grEdu}>
            <strong>{education.degree}</strong>
            <span>
              {education.school} · {education.period}
            </span>
          </p>
        </section>
      </div>
    </article>
  );
}

function MonographTemplate({ className }: VariantProps) {
  const { education } = profile;
  return (
    <article className={cx(styles.page, styles.monograph, className)} aria-hidden="true">
      <div className={styles.monoInner}>
        <header className={styles.monoHeader}>
          <p className={styles.monoKicker}>{profile.role}</p>
          <p className={styles.monoName}>{profile.name}</p>
          <p className={styles.monoContact}>
            {profile.location} <span>·</span> {profile.email} <span>·</span> {profile.website}
          </p>
          <span className={styles.monoMark} />
        </header>

        <section className={styles.monoSection}>
          <h3 className={styles.monoLabel}>Practice</h3>
          <p className={styles.monoText}>{profile.summary}</p>
        </section>

        <section className={styles.monoSection}>
          <h3 className={styles.monoLabel}>Experience</h3>
          {profile.experience.map((job) => (
            <div className={styles.monoJob} key={job.company}>
              <div className={styles.monoJobHead}>
                <p className={styles.monoJobRole}>{job.role}</p>
                <p className={styles.monoJobMeta}>{job.period}</p>
              </div>
              <p className={styles.monoJobCompany}>
                {job.company} · {job.location}
              </p>
              <p className={styles.monoJobText}>{job.bullets.join(' ')}</p>
            </div>
          ))}
        </section>

        <section className={styles.monoSection}>
          <h3 className={styles.monoLabel}>Selected work</h3>
          {profile.projects.map((project) => (
            <p className={styles.monoProject} key={project.name}>
              <strong>{project.name}</strong> — {project.detail}
            </p>
          ))}
        </section>

        <footer className={styles.monoFooter}>
          <p>
            <span>Education</span>
            {education.degree}, {education.school}, {education.period}
          </p>
          <p>
            <span>Skills</span>
            {profile.skills.join(' / ')}
          </p>
        </footer>
      </div>
    </article>
  );
}

export function TemplatePreview({ templateId, className }: TemplatePreviewProps) {
  switch (templateId) {
    case 'ledger':
      return <LedgerTemplate className={className} />;
    case 'column':
      return <ColumnTemplate className={className} />;
    case 'editorial':
      return <EditorialTemplate className={className} />;
    case 'grid':
      return <GridTemplate className={className} />;
    case 'monograph':
      return <MonographTemplate className={className} />;
  }
}

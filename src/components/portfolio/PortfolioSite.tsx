import type { CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import type { PortfolioConfig, PortfolioSectionType } from '../../lib/portfolioTypes';
import { formatDateRange, formatPartialDate } from '../../lib/profileValidation';
import styles from './PortfolioSite.module.css';

const CURRENT_YEAR = new Date().getFullYear();

function href(value: string, kind: 'url' | 'email' = 'url'): string {
  const clean = value.trim();
  if (!clean) return '';
  if (kind === 'email') return `mailto:${clean}`;
  return /^[a-z][a-z0-9+.-]*:/i.test(clean) ? clean : `https://${clean}`;
}

function projectDescription(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

function Hero({ config }: { config: PortfolioConfig }) {
  const { snapshot, theme } = config;
  const image = config.profileImage || snapshot.avatarUrl;
  const location = config.visibility.location ? config.contact.location : '';

  if (theme === 'minimal-dark') {
    return (
      <header className={cx(styles.hero, styles.heroDark)}>
        <div className={styles.darkHeroInner}>
          {image ? (
            <img className={styles.darkPortrait} src={image} alt="" referrerPolicy="no-referrer" />
          ) : null}
          <div>
            <p className={styles.monoLabel}>Hello, I&rsquo;m</p>
            <h1 className={styles.darkName}>{snapshot.fullName || 'Your name'}</h1>
            {config.headline ? <p className={styles.darkHeadline}>{config.headline}</p> : null}
            {location ? <p className={styles.darkLocation}>{location}</p> : null}
          </div>
        </div>
      </header>
    );
  }

  if (theme === 'contemporary') {
    return (
      <header className={cx(styles.hero, styles.heroNeutral)}>
        <div className={styles.neutralHeroCopy}>
          <p className={styles.neutralLabel}>Portfolio</p>
          <h1 className={styles.neutralName}>{snapshot.fullName || 'Your name'}</h1>
          {config.headline ? <p className={styles.neutralHeadline}>{config.headline}</p> : null}
          <div className={styles.neutralHeroMeta}>
            {location ? <span>{location}</span> : null}
            {config.visibility.email && config.contact.email ? (
              <a href={href(config.contact.email, 'email')}>{config.contact.email}</a>
            ) : null}
          </div>
        </div>
        {image ? (
          <div className={styles.neutralPortrait}>
            <img src={image} alt="" referrerPolicy="no-referrer" />
          </div>
        ) : null}
      </header>
    );
  }

  return (
    <header className={cx(styles.hero, styles.heroEditorial)}>
      <p className={styles.editorialKicker}>
        Portfolio{location ? ` · ${location}` : ''}
      </p>
      <h1 className={styles.editorialName}>{snapshot.fullName || 'Your name'}</h1>
      {config.headline ? <p className={styles.editorialHeadline}>{config.headline}</p> : null}
      <div className={styles.editorialHeroFoot}>
        {config.visibility.email && config.contact.email ? (
          <a href={href(config.contact.email, 'email')}>{config.contact.email}</a>
        ) : null}
        {config.visibility.website && config.contact.website ? (
          <a href={href(config.contact.website)} target="_blank" rel="noreferrer">
            {config.contact.website.replace(/^https?:\/\//i, '')}
          </a>
        ) : null}
      </div>
    </header>
  );
}

function About({ config }: { config: PortfolioConfig }) {
  if (!config.about.trim()) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-about">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>About</p>
        <h2 id="portfolio-about" className={styles.sectionTitle}>
          A little context
        </h2>
      </div>
      <p className={styles.aboutText}>{config.about}</p>
    </section>
  );
}

function Skills({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.skills.length) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-skills">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Skills</p>
        <h2 id="portfolio-skills" className={styles.sectionTitle}>
          What I work with
        </h2>
      </div>
      <ul className={styles.skillList}>
        {config.snapshot.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
    </section>
  );
}

function Projects({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.projects.length) return null;
  const highlighted = new Set(config.highlightedProjectIds);
  const projects = [...config.snapshot.projects].sort((a, b) => {
    const aFeatured = highlighted.has(a.id) ? 1 : 0;
    const bFeatured = highlighted.has(b.id) ? 1 : 0;
    return bFeatured - aFeatured;
  });

  return (
    <section className={styles.section} aria-labelledby="portfolio-projects">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Projects</p>
        <h2 id="portfolio-projects" className={styles.sectionTitle}>
          Selected work
        </h2>
      </div>
      <div className={styles.projectGrid}>
        {projects.map((project, index) => {
          const featured = highlighted.has(project.id);
          return (
            <article
              key={project.id}
              className={cx(styles.projectCard, featured && styles.projectFeatured)}
            >
              <div className={styles.projectTop}>
                <span className={styles.projectIndex}>{String(index + 1).padStart(2, '0')}</span>
                {featured ? <span className={styles.featuredTag}>Featured</span> : null}
              </div>
              <h3 className={styles.projectName}>
                {project.url ? (
                  <a href={href(project.url)} target="_blank" rel="noreferrer">
                    {project.name || 'Untitled project'}
                  </a>
                ) : (
                  project.name || 'Untitled project'
                )}
              </h3>
              {project.languages.length ? (
                <p className={styles.projectTech}>{project.languages.join(' · ')}</p>
              ) : null}
              {projectDescription(project.description).length ? (
                <ul className={styles.projectPoints}>
                  {projectDescription(project.description).map((line, lineIndex) => (
                    <li key={`${project.id}-line-${lineIndex}`}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Experience({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.experience.length) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-experience">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Experience</p>
        <h2 id="portfolio-experience" className={styles.sectionTitle}>
          Where I&rsquo;ve worked
        </h2>
      </div>
      <ol className={styles.timeline}>
        {config.snapshot.experience.map((item) => (
          <li key={item.id} className={styles.timelineItem}>
            <div className={styles.timelineMeta}>
              <span>{formatDateRange(item.startDate, item.endDate, item.current)}</span>
              {item.location ? <span>{item.location}</span> : null}
            </div>
            <div className={styles.timelineBody}>
              <h3 className={styles.timelineTitle}>{item.title || 'Role'}</h3>
              {item.company ? <p className={styles.timelineCompany}>{item.company}</p> : null}
              {item.description ? (
                <ul className={styles.entryPoints}>
                  {item.description
                    .split(/\r?\n/)
                    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
                    .filter(Boolean)
                    .map((line, index) => (
                      <li key={`${item.id}-line-${index}`}>{line}</li>
                    ))}
                </ul>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Education({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.education.length) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-education">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Education</p>
        <h2 id="portfolio-education" className={styles.sectionTitle}>
          Learning
        </h2>
      </div>
      <ul className={styles.simpleList}>
        {config.snapshot.education.map((item) => (
          <li key={item.id}>
            <div className={styles.simpleHead}>
              <h3>{item.degree || item.school || 'Qualification'}</h3>
              <span>{formatDateRange(item.startDate, item.endDate, false)}</span>
            </div>
            {item.school && item.degree ? <p className={styles.simpleSub}>{item.school}</p> : null}
            {item.description ? <p className={styles.simpleText}>{item.description}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Achievements({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.achievements.length) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-achievements">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Achievements</p>
        <h2 id="portfolio-achievements" className={styles.sectionTitle}>
          Moments worth noting
        </h2>
      </div>
      <ul className={styles.simpleList}>
        {config.snapshot.achievements.map((item) => (
          <li key={item.id}>
            <div className={styles.simpleHead}>
              <h3>{item.title || 'Achievement'}</h3>
              {item.date ? <span>{item.date}</span> : null}
            </div>
            {item.organization ? <p className={styles.simpleSub}>{item.organization}</p> : null}
            {item.detail && item.detail !== item.title ? (
              <p className={styles.simpleText}>{item.detail}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Certifications({ config }: { config: PortfolioConfig }) {
  if (!config.snapshot.certifications.length) return null;
  return (
    <section className={styles.section} aria-labelledby="portfolio-certifications">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Certifications</p>
        <h2 id="portfolio-certifications" className={styles.sectionTitle}>
          Credentials
        </h2>
      </div>
      <ul className={styles.certList}>
        {config.snapshot.certifications.map((item) => (
          <li key={item.id}>
            <div>
              <h3>{item.name || 'Certification'}</h3>
              {item.authority ? <p className={styles.simpleSub}>{item.authority}</p> : null}
            </div>
            <div className={styles.certMeta}>
              {item.issueDate ? <span>{formatPartialDate(item.issueDate)}</span> : null}
              {item.url ? (
                <a href={href(item.url)} target="_blank" rel="noreferrer">
                  View
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contact({ config }: { config: PortfolioConfig }) {
  const items = [
    config.visibility.email && config.contact.email
      ? { label: 'Email', value: config.contact.email, href: href(config.contact.email, 'email') }
      : null,
    config.visibility.location && config.contact.location
      ? { label: 'Location', value: config.contact.location, href: '' }
      : null,
    config.visibility.website && config.contact.website
      ? { label: 'Website', value: config.contact.website.replace(/^https?:\/\//i, ''), href: href(config.contact.website) }
      : null,
    config.visibility.linkedin && config.contact.linkedin
      ? { label: 'LinkedIn', value: config.contact.linkedin.replace(/^https?:\/\//i, ''), href: href(config.contact.linkedin) }
      : null,
    config.visibility.github && config.contact.github
      ? { label: 'GitHub', value: config.contact.github, href: href(config.contact.github) }
      : null,
  ].filter((item): item is { label: string; value: string; href: string } => item !== null);

  if (!items.length) return null;

  return (
    <section className={styles.section} aria-labelledby="portfolio-contact">
      <div className={styles.sectionHead}>
        <p className={styles.sectionLabel}>Contact</p>
        <h2 id="portfolio-contact" className={styles.sectionTitle}>
          Say hello
        </h2>
      </div>
      <ul className={styles.contactList}>
        {items.map((item) => (
          <li key={item.label}>
            <span className={styles.contactLabel}>{item.label}</span>
            {item.href ? (
              <a href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
                {item.value}
              </a>
            ) : (
              <span>{item.value}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Section({ config, type }: { config: PortfolioConfig; type: PortfolioSectionType }) {
  switch (type) {
    case 'hero':
      return <Hero config={config} />;
    case 'about':
      return <About config={config} />;
    case 'skills':
      return <Skills config={config} />;
    case 'projects':
      return <Projects config={config} />;
    case 'experience':
      return <Experience config={config} />;
    case 'education':
      return <Education config={config} />;
    case 'achievements':
      return <Achievements config={config} />;
    case 'certifications':
      return <Certifications config={config} />;
    case 'contact':
      return <Contact config={config} />;
  }
}

/**
 * Public portfolio renderer shared by the editor preview and the public route.
 * The three themes change layout and type, not just colour.
 */
export function PortfolioSite({ config }: { config: PortfolioConfig }) {
  const style = { '--portfolio-accent': config.accentColor } as CSSProperties;
  const sections = config.sections.filter((section) => section.enabled);

  return (
    <div
      className={cx(
        styles.site,
        styles[config.theme],
        styles[`type-${config.typography}`],
      )}
      style={style}
    >
      <main className={styles.main}>
        {sections.map((section) => (
          <Section key={section.id} config={config} type={section.type} />
        ))}
      </main>
      <footer className={styles.footer}>
        <span>
          © {CURRENT_YEAR} {config.snapshot.fullName || 'Portfolio'}
        </span>
        <a href="/">Built with Career Profile</a>
      </footer>
    </div>
  );
}

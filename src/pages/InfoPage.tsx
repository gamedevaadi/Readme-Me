import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '../components/ui/Icons';
import { INFO_PAGES, SITE_TITLE, type InfoPageKind } from '../content/infoPages';
import { cx } from '../lib/cx';
import styles from './InfoPage.module.css';

interface InfoPageProps {
  kind: InfoPageKind;
}

/**
 * Honest status pages for routes whose features belong to later milestones
 * (accounts, legal documents, contact channels). They never pretend to be
 * working features.
 */
export function InfoPage({ kind }: InfoPageProps) {
  const page = INFO_PAGES[kind];
  const hasAside = Boolean(page.asideItems && page.asideItems.length > 0);

  useEffect(() => {
    document.title = `${page.title} ${page.accent} — Career Profile`;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [page]);

  return (
    <div className={styles.page}>
      <div className={cx('container', styles.grid, !hasAside && styles.gridSingle)}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{page.eyebrow}</p>
          <h1 className={styles.title}>
            {page.title} <em className="serif-accent">{page.accent}</em>
          </h1>

          {page.body.map((paragraph) => (
            <p className={styles.body} key={paragraph}>
              {paragraph}
            </p>
          ))}

          <div className={styles.actions}>
            {page.actions.map((action) => (
              <Link
                key={action.label}
                to={action.to}
                className={cx(
                  'btn',
                  action.variant === 'primary' ? 'btn--primary' : 'btn--secondary',
                )}
              >
                {action.label}
                {action.variant === 'primary' ? (
                  <ArrowRightIcon className="btn__icon" />
                ) : null}
              </Link>
            ))}
          </div>
        </div>

        {hasAside ? (
          <aside className={styles.aside} aria-label={page.asideTitle}>
            <p className={styles.asideTitle}>{page.asideTitle}</p>
            <ol className={styles.asideList}>
              {page.asideItems?.map((item, index) => (
                <li key={item}>
                  <span className={styles.asideIndex}>{String(index + 1).padStart(2, '0')}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

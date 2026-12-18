import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './SectionIntro.module.css';

interface SectionIntroProps {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  tone?: 'light' | 'dark';
  /** Applied to the heading so sections can use aria-labelledby. */
  titleId?: string;
  className?: string;
}

export function SectionIntro({
  eyebrow,
  title,
  lede,
  tone = 'light',
  titleId,
  className,
}: SectionIntroProps) {
  return (
    <div className={cx(styles.intro, tone === 'dark' && styles.dark, className)}>
      <div className={styles.headingGroup}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
      </div>
      {lede ? <p className={styles.lede}>{lede}</p> : null}
    </div>
  );
}

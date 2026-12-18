import { Link } from 'react-router-dom';
import { cx } from '../../lib/cx';
import styles from './Brand.module.css';

interface BrandProps {
  to?: string;
  tone?: 'ink' | 'light';
  showTag?: boolean;
  className?: string;
}

/**
 * Text wordmark used in the auth and application shells. The marketing header
 * and footer keep their own larger lockups.
 */
export function Brand({ to = '/', tone = 'ink', showTag = true, className }: BrandProps) {
  return (
    <Link to={to} className={cx(styles.brand, tone === 'light' && styles.light, className)}>
      <span className={styles.name}>Career Profile</span>
      {showTag ? <span className={styles.tag}>working title</span> : null}
    </Link>
  );
}

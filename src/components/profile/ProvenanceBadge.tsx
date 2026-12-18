import { cx } from '../../lib/cx';
import { sourceName, type ProfileSource } from '../../lib/profileTypes';
import styles from './ProvenanceBadge.module.css';

interface ProvenanceBadgeProps {
  source: ProfileSource;
  confirmed?: boolean;
  className?: string;
}

/**
 * Shows where a single field or item came from. Imported data is always
 * labelled separately from data the person typed or added themselves.
 */
export function ProvenanceBadge({ source, confirmed = true, className }: ProvenanceBadgeProps) {
  const manual = source === 'manual';
  const label = manual
    ? 'Added manually'
    : confirmed
      ? `From ${sourceName(source)} · confirmed by you`
      : `From ${sourceName(source)} · needs review`;

  return (
    <span
      className={cx(
        styles.badge,
        manual ? styles.manual : confirmed ? styles.imported : styles.unconfirmed,
        className,
      )}
    >
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}

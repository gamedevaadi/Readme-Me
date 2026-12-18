import styles from './FullPageLoader.module.css';

interface FullPageLoaderProps {
  label?: string;
}

/** Calm full-viewport loading state used while the session is being checked. */
export function FullPageLoader({ label = 'Loading' }: FullPageLoaderProps) {
  return (
    <div className={styles.loader} role="status" aria-live="polite">
      <span className={styles.brand} aria-hidden="true">
        Career Profile
      </span>
      <span className={styles.bar} aria-hidden="true" />
      <span className={styles.label}>{label}…</span>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { AuthShell } from '../../components/auth/AuthShell';
import { FullPageLoader } from '../../components/ui/FullPageLoader';
import { ArrowRightIcon, AlertIcon } from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { clearAuthNext, readAuthNext } from '../../lib/redirect';
import styles from './auth.module.css';

/** Reads an OAuth / email-link error that Supabase puts in the URL hash or query. */
function readCallbackError(): string | null {
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    const code = hash.get('error_code') ?? query.get('error_code');
    const description =
      hash.get('error_description') ?? query.get('error_description') ?? hash.get('error') ?? query.get('error');

    if (!code && !description) return null;

    const text = (description ?? '').replace(/\+/g, ' ').toLowerCase();
    if (code === 'otp_expired' || text.includes('expired') || text.includes('invalid')) {
      return 'That link has expired or was already used. Request a new one and try again.';
    }
    return "We couldn't complete that sign-in. Please try again.";
  } catch {
    return null;
  }
}

/**
 * Shared landing point for Google sign-in and email links. Supabase has
 * already turned the URL tokens into a session by the time this renders; all
 * that is left is to send the person to the right place.
 */
export function AuthCallbackPage() {
  usePageTitle('Finishing sign-in');

  const { user, initializing, isRecovery } = useAuth();
  const navigate = useNavigate();
  const [callbackError] = useState(readCallbackError);

  useEffect(() => {
    if (initializing || callbackError || !user) return;

    const next = isRecovery ? '/reset-password' : (readAuthNext() ?? '/dashboard');
    clearAuthNext();
    navigate(next, { replace: true });
  }, [initializing, callbackError, user, isRecovery, navigate]);

  if (callbackError) {
    return (
      <AuthShell>
        <div className={styles.statusCard}>
          <span className={cx(styles.statusMark, styles.statusMarkError)} aria-hidden="true">
            <AlertIcon width={22} height={22} />
          </span>
          <div className={styles.head}>
            <p className={styles.eyebrow}>Sign-in incomplete</p>
            <h1 className={styles.title}>
              We couldn&rsquo;t finish <em className="serif-accent">signing you in.</em>
            </h1>
            <p className={styles.intro}>{callbackError}</p>
          </div>
          <div className={styles.statusActions}>
            <Link to="/sign-in" className="btn btn--primary btn--block">
              Back to sign in
              <ArrowRightIcon className="btn__icon" />
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (initializing || user) {
    return <FullPageLoader label="Finishing sign-in" />;
  }

  return (
    <AuthShell>
      <div className={styles.statusCard}>
        <span className={cx(styles.statusMark, styles.statusMarkError)} aria-hidden="true">
          <AlertIcon width={22} height={22} />
        </span>
        <div className={styles.head}>
          <p className={styles.eyebrow}>Sign-in incomplete</p>
          <h1 className={styles.title}>
            That sign-in link didn&rsquo;t <em className="serif-accent">work.</em>
          </h1>
          <p className={styles.intro}>
            The link may have expired or already been used. Start again from the sign-in page.
          </p>
        </div>
        <div className={styles.statusActions}>
          <Link to="/sign-in" className="btn btn--primary btn--block">
            Back to sign in
            <ArrowRightIcon className="btn__icon" />
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

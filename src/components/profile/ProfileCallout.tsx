import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { cx } from '../../lib/cx';
import { getCareerProfile } from '../../lib/profile';
import {
  hasProfileContent,
  summarizeProfile,
  type CareerProfile,
} from '../../lib/profileTypes';
import { ArrowRightIcon, StoryIcon, UserIcon } from '../ui/Icons';
import styles from './ProfileCallout.module.css';

type Status = 'loading' | 'ready' | 'error';

const LOAD_FALLBACK = "We couldn't load your career profile. Please try again.";

/**
 * Dashboard summary of the signed-in user's structured career profile. Loads
 * independently of the resume list so a failure in one never hides the other.
 */
export function ProfileCallout() {
  const { user } = useAuth();
  const userId = user?.id ?? '';

  const [profile, setProfile] = useState<CareerProfile | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getCareerProfile(userId)
      .then((loaded) => {
        if (cancelled) return;
        setProfile(loaded);
        setLoadError(null);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : LOAD_FALLBACK);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  function retry() {
    setStatus('loading');
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  const filled = profile ? hasProfileContent(profile) : false;
  const summary = profile && filled ? summarizeProfile(profile) : '';
  const name = profile?.basics.fullName.trim() ?? '';
  const headline = profile?.basics.headline.trim() ?? '';

  return (
    <section className={styles.callout} aria-labelledby="profile-callout-heading">
      <div className={styles.lead}>
        <span className={styles.mark} aria-hidden="true">
          <UserIcon width={20} height={20} />
        </span>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Career profile</p>
          <h2 id="profile-callout-heading" className={styles.title}>
            {status === 'loading'
              ? 'Loading your career profile…'
              : status === 'ready' && filled
                ? name
                  ? `Your career profile, ${name}`
                  : 'Your career profile is taking shape'
                : status === 'ready'
                  ? 'Start your career profile'
                  : 'Your career profile'}
          </h2>

          {status === 'loading' ? (
            <p className={styles.text} role="status" aria-live="polite">
              <span className="btn__spinner" aria-hidden="true" />
              <span>Checking what you have saved so far…</span>
            </p>
          ) : null}

          {status === 'error' ? (
            <p className={styles.error} role="alert">
              {loadError ?? LOAD_FALLBACK}{' '}
              <button type="button" className={styles.retry} onClick={retry}>
                Try again
              </button>
            </p>
          ) : null}

          {status === 'ready' && filled ? (
            <>
              <p className={styles.text}>
                {[headline, summary].filter(Boolean).join(' · ') || 'Profile basics saved.'}
              </p>
              <p className={styles.meta}>
                Imported details are labelled with their source; anything you edit becomes “Added
                manually”.
              </p>
            </>
          ) : null}

          {status === 'ready' && !filled ? (
            <p className={styles.text}>
              Bring together your experience, education, skills, certifications and projects once,
              then reuse them. Import from GitHub or LinkedIn, or type it in yourself — nothing is
              saved until you confirm it.
            </p>
          ) : null}
        </div>
      </div>

      <div className={styles.actions}>
        <Link to="/dashboard/profile" className={cx('btn btn--secondary', styles.cta)}>
          <StoryIcon width={16} height={16} />
          {status === 'ready' && filled ? 'View career profile' : 'Open career profile'}
          <ArrowRightIcon className="btn__icon" width={16} height={16} />
        </Link>
      </div>
    </section>
  );
}

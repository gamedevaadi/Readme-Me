import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ProfileForm } from '../../components/profile/ProfileForm';
import { FormAlert } from '../../components/ui/Form';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  InfoIcon,
  PencilIcon,
} from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { getCareerProfile, saveCareerProfile } from '../../lib/profile';
import {
  addManualItem,
  editorSnapshot,
  markBasicsEdited,
  markItemEdited,
  removeItem,
} from '../../lib/profileEdit';
import {
  emptyErrors,
  emptyProfile,
  hasProfileContent,
  type BasicFieldKey,
  type CareerProfile,
  type ListSectionKey,
  type ProfileErrors,
} from '../../lib/profileTypes';
import {
  countProfileErrors,
  hasProfileErrors,
  normalizeProfile,
  validateProfile,
} from '../../lib/profileValidation';
import styles from './ProfileImportPage.module.css';

type LoadStatus = 'loading' | 'ready' | 'error';

/**
 * The manual editor: the one place where every part of the career profile can
 * be typed, corrected or removed. Unchanged imported items keep their source
 * label; any edit or addition becomes "Added manually".
 */
export function ManualProfilePage() {
  usePageTitle('Edit career profile');

  const { user } = useAuth();
  const userId = user?.id ?? '';

  const [profile, setProfile] = useState<CareerProfile>(emptyProfile);
  const [saved, setSaved] = useState<CareerProfile>(emptyProfile);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [errors, setErrors] = useState<ProfileErrors>(emptyErrors);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getCareerProfile(userId)
      .then((loaded) => {
        if (cancelled) return;
        const next = loaded ?? emptyProfile();
        setProfile(next);
        setSaved(next);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : "We couldn't load your career profile. Please try again.",
        );
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  const dirty = status === 'ready' && editorSnapshot(profile) !== editorSnapshot(saved);
  const hadSavedContent = hasProfileContent(saved);

  // Warn before closing or reloading the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  function retryLoad() {
    setStatus('loading');
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function handleBasicsChange(key: BasicFieldKey, value: string) {
    setProfile((previous) => markBasicsEdited(previous, key, value));
    setSaveError(null);
    setErrors((previous) =>
      previous.basics[key] ? { ...previous, basics: { ...previous.basics, [key]: undefined } } : previous,
    );
  }

  function handleItemChange(
    section: ListSectionKey,
    id: string,
    field: string,
    value: string | boolean | string[],
  ) {
    setProfile((previous) => markItemEdited(previous, section, id, field, value));
    setSaveError(null);
    setErrors((previous) => {
      const itemErrors = previous[section][id];
      if (!itemErrors?.[field]) return previous;
      return {
        ...previous,
        [section]: { ...previous[section], [id]: { ...itemErrors, [field]: undefined } },
      };
    });
  }

  function handleAddItem(section: ListSectionKey) {
    setProfile((previous) => addManualItem(previous, section));
    setSaveError(null);
  }

  function handleRemoveItem(section: ListSectionKey, id: string) {
    setProfile((previous) => removeItem(previous, section, id));
    setSaveError(null);
    setErrors((previous) => {
      if (!previous[section][id]) return previous;
      const nextSection = { ...previous[section] };
      delete nextSection[id];
      return { ...previous, [section]: nextSection };
    });
  }

  function handleReset() {
    setProfile(saved);
    setErrors(emptyErrors());
    setSaveError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || saving || !dirty) return;

    setSaveError(null);
    const nextErrors = validateProfile(profile);
    setErrors(nextErrors);
    if (hasProfileErrors(nextErrors)) {
      const count = countProfileErrors(nextErrors);
      setSaveError(
        `${count} ${count === 1 ? 'detail needs' : 'details need'} attention before saving. Check the highlighted ${count === 1 ? 'field' : 'fields'} below.`,
      );
      window.requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        if (!first) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        first.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        first.focus({ preventScroll: true });
      });
      return;
    }

    setSaving(true);
    try {
      const normalized = normalizeProfile(profile);
      const stored = await saveCareerProfile(userId, normalized);
      setProfile(stored);
      setSaved(stored);
      setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "We couldn't save your career profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const backLink = (
    <Link to="/dashboard/profile" className={styles.back}>
      <ArrowLeftIcon width={16} height={16} />
      Career profile
    </Link>
  );

  const header = (
    <header className={styles.head}>
      <div className={styles.headCopy}>
        <p className={styles.eyebrow}>Manual entry</p>
        <h1 className={styles.title}>
          {hadSavedContent ? (
            <>
              Edit your <em className="serif-accent">career profile.</em>
            </>
          ) : (
            <>
              Add your details, <em className="serif-accent">manually.</em>
            </>
          )}
        </h1>
        <p className={styles.headText}>
          {hadSavedContent
            ? 'Correct anything an import brought in, remove what you do not need, or add the details a file could not give us. Nothing changes in your profile until you choose Save changes.'
            : 'Type in as much or as little as you like. You can start with your name and add roles, education, skills, certifications and projects whenever you are ready.'}
        </p>
      </div>
    </header>
  );

  if (status === 'loading') {
    return (
      <div className={styles.page}>
        <div className="container">
          {backLink}
          {header}
          <div className={styles.loadingCard} role="status" aria-live="polite">
            <span className="btn__spinner" aria-hidden="true" />
            <span>Loading your career profile…</span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className={styles.page}>
        <div className="container">
          {backLink}
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateMark} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>We couldn&rsquo;t load your career profile</h1>
            <p className={styles.stateText}>
              {loadError ?? "We couldn't load your career profile. Please try again."}
            </p>
            <button type="button" className="btn btn--secondary" onClick={retryLoad}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const saveStatus = saving
    ? 'Saving…'
    : dirty
      ? 'You have unsaved changes.'
      : savedAt
        ? `Saved at ${savedAt}.`
        : hadSavedContent
          ? 'All changes saved.'
          : 'Nothing saved yet — add a detail and choose Save changes.';

  return (
    <div className={styles.page}>
      <div className="container">
        {backLink}
        {header}

        <div className={styles.layout}>
          <form className={styles.panel} onSubmit={handleSubmit} noValidate aria-label="Career profile">
            {saveError ? <FormAlert>{saveError}</FormAlert> : null}

            {savedAt && !dirty ? (
              <FormAlert tone="success" title="Career profile saved">
                Your changes are stored in your account. Imported items keep their source label until
                you edit them — anything you changed or added is marked as added manually.
              </FormAlert>
            ) : null}

            <ProfileForm
              idPrefix="manual"
              mode="manual"
              profile={profile}
              errors={errors}
              onBasicsChange={handleBasicsChange}
              onItemChange={handleItemChange}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onToggleField={() => undefined}
              onToggleItem={() => undefined}
              disabled={saving}
            />

            <div className={styles.saveBar}>
              <p className={styles.saveStatus} role="status" aria-live="polite">
                {saveStatus}
              </p>
              <div className={styles.saveActions}>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleReset}
                  disabled={!dirty || saving}
                >
                  Reset
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={!dirty || saving}
                  aria-busy={saving || undefined}
                >
                  {saving ? (
                    <>
                      <span className="btn__spinner" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <CheckIcon width={17} height={17} />
                      Save changes
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          <aside className={styles.aside} aria-label="About your career profile">
            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Stored with your account</p>
              <p className={styles.asideValue}>Private to you</p>
              <p className={styles.asideText}>
                Your career profile is saved per user and protected so only you can read or change
                it. It is the single source of truth for the resumes you build later.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>About the labels</p>
              <p className={styles.asideText}>
                Every field shows where it came from. Imported items say “From GitHub · confirmed by
                you” or “From LinkedIn…”, and anything you type or change here switches to{' '}
                <strong>Added manually</strong> — even if it started life in an import.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Add another source</p>
              <p className={styles.asideText}>
                You can combine sources. Imports never overwrite or duplicate what is already in
                your profile unless you tick to include it.
              </p>
              <div className={styles.asideLinks}>
                <Link to="/dashboard/profile/import/github" className={styles.asideLink}>
                  <PencilIcon width={15} height={15} />
                  Import from GitHub
                </Link>
                <Link to="/dashboard/profile/import/linkedin" className={styles.asideLink}>
                  <PencilIcon width={15} height={15} />
                  Import from LinkedIn
                </Link>
              </div>
            </div>

            <p className={styles.asideNote}>
              <InfoIcon width={16} height={16} />
              <span>
                Dates use YYYY or YYYY-MM, like 2023 or 2023-04. Missing details are never filled in
                for you — if something is not known, it stays blank.
              </span>
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ProfileForm } from '../../components/profile/ProfileForm';
import { FormAlert, TextField } from '../../components/ui/Form';
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  GithubIcon,
  InfoIcon,
} from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import {
  attachRepoLanguages,
  buildGithubDraft,
  GITHUB_IMPORT_FIELDS,
  lookupGithubProfile,
  type GithubLookupResult,
} from '../../lib/github';
import { getCareerProfile, saveCareerProfile } from '../../lib/profile';
import { setBasicsValue, setItemValue } from '../../lib/profileEdit';
import {
  applyImport,
  buildInitialSelection,
  conflictingBasics,
  countSelected,
  hasExistingItem,
} from '../../lib/profileImport';
import {
  emptyErrors,
  emptyProfile,
  emptySelection,
  type BasicFieldKey,
  type CareerProfile,
  type ImportSelection,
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

const STEPS = ['Find your profile', 'Choose repositories', 'Review and confirm'] as const;
const SECTION_KEYS: readonly ListSectionKey[] = ['projects'];

const UPDATED_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : UPDATED_FORMAT.format(date);
}

type Step = 'lookup' | 'repos' | 'review';

/**
 * Three-step GitHub import: public lookup → explicit repository selection
 * (nothing is ticked for you) → editable review before anything is saved.
 */
export function GithubImportPage() {
  usePageTitle('Import from GitHub');

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';

  // The profile already stored for this user, used to default the review step.
  const [existing, setExisting] = useState<CareerProfile | null>(null);
  const [existingStatus, setExistingStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [existingError, setExistingError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [step, setStep] = useState<Step>('lookup');
  const [username, setUsername] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [result, setResult] = useState<GithubLookupResult | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preparing, setPreparing] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);

  const [draft, setDraft] = useState<CareerProfile | null>(null);
  const [selection, setSelection] = useState<ImportSelection>(emptySelection);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errors, setErrors] = useState<ProfileErrors>(emptyErrors);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getCareerProfile(userId)
      .then((loaded) => {
        if (cancelled) return;
        setExisting(loaded ?? emptyProfile());
        setExistingStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setExistingError(
          error instanceof Error ? error.message : "We couldn't load your career profile. Please try again.",
        );
        setExistingStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  function retryExisting() {
    setExistingStatus('loading');
    setExistingError(null);
    setReloadKey((key) => key + 1);
  }

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookupBusy) return;
    setLookupError(null);
    setPrepError(null);
    setLookupBusy(true);
    try {
      const found = await lookupGithubProfile(username);
      setResult(found);
      setSelected(new Set());
      setStep('repos');
    } catch (error) {
      setLookupError(
        error instanceof Error ? error.message : "We couldn't look up that GitHub profile. Please try again.",
      );
    } finally {
      setLookupBusy(false);
    }
  }

  function backToLookup() {
    setResult(null);
    setSelected(new Set());
    setPrepError(null);
    setStep('lookup');
  }

  function startOver() {
    setResult(null);
    setSelected(new Set());
    setDraft(null);
    setSelection(emptySelection());
    setWarnings([]);
    setErrors(emptyErrors());
    setSaveError(null);
    setPrepError(null);
    setLookupError(null);
    setStep('lookup');
  }

  function toggleRepo(fullName: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(fullName)) next.delete(fullName);
      else next.add(fullName);
      return next;
    });
  }

  async function handleContinue() {
    if (!result || !existing || preparing) return;
    setPreparing(true);
    setPrepError(null);
    try {
      const chosen = result.repos.filter((repo) => selected.has(repo.fullName));
      const notes: string[] = [
        'Only the repositories you ticked are included — nothing was added automatically.',
        'Repository languages stay with each project as metadata. They are never added to your skills or treated as your skill level.',
      ];

      let repos = chosen;
      if (chosen.length > 0) {
        const enriched = await attachRepoLanguages(chosen);
        repos = enriched.repos;
        if (enriched.failed > 0) {
          notes.push(
            `Language details for ${enriched.failed} ${enriched.failed === 1 ? 'repository' : 'repositories'} couldn't be loaded, so the main language from the repository listing is shown instead.`,
          );
        }
        if (enriched.skipped > 0) {
          notes.push(
            `Language details are only looked up for ${chosen.length - enriched.skipped} repositories at a time, so the rest show their main language.`,
          );
        }
      }

      const nextDraft = normalizeProfile(buildGithubDraft(result.profile, repos));
      setDraft(nextDraft);
      setSelection(
        buildInitialSelection(existing, nextDraft, {
          fields: GITHUB_IMPORT_FIELDS,
          sections: SECTION_KEYS,
        }),
      );
      setWarnings(notes);
      setErrors(emptyErrors());
      setSaveError(null);
      setStep('review');
    } catch (error) {
      setPrepError(
        error instanceof Error ? error.message : "We couldn't prepare those repositories. Please try again.",
      );
    } finally {
      setPreparing(false);
    }
  }

  function handleBackToRepos() {
    setErrors(emptyErrors());
    setSaveError(null);
    setStep('repos');
  }

  function handleToggleField(key: BasicFieldKey, checked: boolean) {
    setSelection((previous) => ({ ...previous, fields: { ...previous.fields, [key]: checked } }));
    setSaveError(null);
  }

  function handleToggleItem(section: ListSectionKey, id: string, checked: boolean) {
    setSelection((previous) => ({
      ...previous,
      [section]: { ...(previous[section] as Record<string, boolean>), [id]: checked },
    }));
    setSaveError(null);
  }

  async function handleConfirm() {
    if (!draft || !existing || !result || saving) return;
    setSaveError(null);

    const chosen = countSelected(selection);
    if (chosen === 0) {
      setSaveError('Nothing is ticked yet. Tick at least one detail to import, or start over to change repositories.');
      return;
    }

    const nextErrors = validateProfile(draft, selection);
    setErrors(nextErrors);
    if (hasProfileErrors(nextErrors)) {
      const count = countProfileErrors(nextErrors);
      setSaveError(
        `${count} ${count === 1 ? 'detail needs' : 'details need'} attention before saving. Fix the highlighted ${count === 1 ? 'field' : 'fields'}, or untick anything you do not want to import.`,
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
      const chosenRepos = draft.projects.filter((item) => selection.projects[item.id]).length;
      const outcome = applyImport(existing, draft, selection, {
        source: 'github',
        label: 'GitHub profile',
        detail: `@${result.profile.login}${
          chosenRepos > 0
            ? ` · ${chosenRepos} ${chosenRepos === 1 ? 'repository' : 'repositories'}`
            : ' · profile details only'
        }`,
      });
      await saveCareerProfile(userId, normalizeProfile(outcome.profile));
      navigate('/dashboard/profile', { replace: true, state: { imported: 'GitHub' } });
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "We couldn't save your career profile. Please try again.",
      );
      setSaving(false);
    }
  }

  const stepIndex = step === 'lookup' ? 0 : step === 'repos' ? 1 : 2;

  const backLink = (
    <Link to="/dashboard/profile" className={styles.back}>
      <ArrowLeftIcon width={16} height={16} />
      Career profile
    </Link>
  );

  const header = (
    <header className={styles.head}>
      <div className={styles.headCopy}>
        <p className={styles.eyebrow}>GitHub import</p>
        <h1 className={styles.title}>
          Import from <em className="serif-accent">GitHub.</em>
        </h1>
        <p className={styles.headText}>
          Bring in your public GitHub profile and the repositories you choose. You will see
          everything first and can edit or untick any detail before it is saved to your career
          profile.
        </p>
        <ol className={styles.steps} aria-label="Import steps">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={cx(
                styles.step,
                index === stepIndex && styles.stepActive,
                index < stepIndex && styles.stepDone,
              )}
              aria-current={index === stepIndex ? 'step' : undefined}
            >
              <span className={styles.stepNum} aria-hidden="true">
                {index < stepIndex ? <CheckIcon width={12} height={12} /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </div>
    </header>
  );

  if (existingStatus === 'loading') {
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

  if (existingStatus === 'error' || !existing) {
    return (
      <div className={styles.page}>
        <div className="container">
          {backLink}
          {header}
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateMark} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h2 className={styles.stateTitle}>We couldn&rsquo;t load your career profile</h2>
            <p className={styles.stateText}>
              {existingError ?? "We couldn't load your career profile. Please try again."}
            </p>
            <button type="button" className="btn btn--secondary" onClick={retryExisting}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const profile = result?.profile ?? null;
  const repos = result?.repos ?? [];
  const allSelected = repos.length > 0 && selected.size === repos.length;

  const activeFields: BasicFieldKey[] = draft
    ? GITHUB_IMPORT_FIELDS.filter((key) => draft.basics[key].trim().length > 0)
    : [];
  const conflicts = draft ? conflictingBasics(existing, draft, activeFields) : new Set<BasicFieldKey>();
  const fieldNotes: Partial<Record<BasicFieldKey, string>> = {};
  for (const key of conflicts) {
    fieldNotes[key] = `Replaces your current value: “${existing.basics[key]}”. Leave this unticked to keep what you have.`;
  }
  const projectNotes: Record<string, string> = {};
  if (draft) {
    for (const item of draft.projects) {
      if (hasExistingItem(existing, 'projects', item)) {
        projectNotes[item.id] = 'Already in your profile — skipped by default so you do not get a duplicate.';
      }
    }
  }
  const selectedCount = countSelected(selection);

  return (
    <div className={styles.page}>
      <div className="container">
        {backLink}
        {header}

        <div className={styles.layout}>
          <div className={styles.panel}>
            {step === 'lookup' ? (
              <>
                <div className={styles.panelHead}>
                  <h2 className={styles.panelTitle}>Find your public GitHub profile</h2>
                  <p className={styles.panelText}>
                    Enter the username you use on GitHub. We read only public information through
                    GitHub&rsquo;s public API — no GitHub sign-in, password or access token is needed.
                  </p>
                </div>

                {lookupError ? <FormAlert>{lookupError}</FormAlert> : null}

                <form className={styles.lookupForm} onSubmit={handleLookup} noValidate>
                  <TextField
                    id="github-username"
                    label="GitHub username"
                    placeholder="e.g. octocat"
                    hint="Just the username, or a github.com/… address. Letters, numbers and single hyphens."
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value);
                      if (lookupError) setLookupError(null);
                    }}
                    disabled={lookupBusy}
                  />
                  <button
                    type="submit"
                    className="btn btn--primary"
                    disabled={lookupBusy}
                    aria-busy={lookupBusy || undefined}
                  >
                    {lookupBusy ? (
                      <>
                        <span className="btn__spinner" aria-hidden="true" />
                        Looking up…
                      </>
                    ) : (
                      <>
                        <GithubIcon width={17} height={17} />
                        Look up profile
                      </>
                    )}
                  </button>
                </form>

                <p className={styles.infoBox}>
                  <InfoIcon width={17} height={17} />
                  <span>
                    Nothing is imported automatically. After the lookup you choose which repositories
                    to include, then review every detail before saving.
                  </span>
                </p>
              </>
            ) : null}

            {step === 'repos' && result && profile ? (
              <>
                <div className={styles.panelHead}>
                  <h2 className={styles.panelTitle}>Choose which repositories to include</h2>
                  <p className={styles.panelText}>
                    Repositories start unticked — tick only the ones you want on your profile. Their
                    names, descriptions, links and languages become project entries that you can
                    edit in the next step.
                  </p>
                </div>

                <div className={styles.resultCard}>
                  {profile.avatarUrl ? (
                    <img
                      className={styles.resultAvatar}
                      src={profile.avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <div className={styles.resultBody}>
                    <p className={styles.resultName}>{profile.name || `@${profile.login}`}</p>
                    <p className={styles.resultLogin}>
                      @{profile.login}
                      {profile.location ? ` · ${profile.location}` : ''}
                    </p>
                    {profile.bio ? <p className={styles.resultBio}>{profile.bio}</p> : null}
                    <p className={styles.resultMeta}>
                      {profile.publicRepos} public {profile.publicRepos === 1 ? 'repository' : 'repositories'} on
                      GitHub · showing {repos.length} owned public {repos.length === 1 ? 'repository' : 'repositories'},{' '}
                      most recently updated first
                    </p>
                  </div>
                </div>

                {prepError ? <FormAlert>{prepError}</FormAlert> : null}

                {repos.length === 0 ? (
                  <p className={styles.infoBox}>
                    <InfoIcon width={17} height={17} />
                    <span>
                      This GitHub account has no public repositories of its own. You can still review
                      and import the profile details.
                    </span>
                  </p>
                ) : (
                  <>
                    <div className={styles.repoToolbar}>
                      <p className={styles.selectCount} role="status" aria-live="polite">
                        {selected.size === 0
                          ? 'No repositories selected yet'
                          : `${selected.size} of ${repos.length} selected`}
                      </p>
                      <div className={styles.toolbarActions}>
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={() => setSelected(new Set(repos.map((repo) => repo.fullName)))}
                          disabled={allSelected || preparing}
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={() => setSelected(new Set())}
                          disabled={selected.size === 0 || preparing}
                        >
                          Clear selection
                        </button>
                      </div>
                    </div>

                    <ul className={styles.repoList} aria-label="Public repositories">
                      {repos.map((repo) => {
                        const isSelected = selected.has(repo.fullName);
                        const updated = formatUpdated(repo.updatedAt);
                        return (
                          <li key={repo.fullName}>
                            <label className={cx(styles.repo, isSelected && styles.repoSelected)}>
                              <input
                                type="checkbox"
                                className={styles.repoCheck}
                                checked={isSelected}
                                onChange={() => toggleRepo(repo.fullName)}
                                disabled={preparing}
                              />
                              <span className={styles.repoBody}>
                                <span className={styles.repoNameRow}>
                                  <span className={styles.repoName}>{repo.name}</span>
                                  {repo.fork ? <span className={styles.repoBadge}>Fork</span> : null}
                                  {repo.archived ? (
                                    <span className={styles.repoBadge}>Archived</span>
                                  ) : null}
                                </span>
                                <span
                                  className={cx(
                                    styles.repoDesc,
                                    !repo.description && styles.repoDescMissing,
                                  )}
                                >
                                  {repo.description || 'No description on GitHub'}
                                </span>
                                <span className={styles.repoMeta}>
                                  {repo.language ? <span>{repo.language}</span> : null}
                                  <span>
                                    {repo.stars} {repo.stars === 1 ? 'star' : 'stars'}
                                  </span>
                                  {updated ? (
                                    <span>
                                      Updated <time dateTime={repo.updatedAt}>{updated}</time>
                                    </span>
                                  ) : null}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}

                <p className={styles.infoBox}>
                  <InfoIcon width={17} height={17} />
                  <span>
                    A repository&rsquo;s programming languages describe that repository. They are
                    shown with the project only and are <strong>never added to your skills</strong>{' '}
                    or treated as your skill level.
                  </span>
                </p>

                <div className={styles.saveBar}>
                  <p className={styles.saveStatus}>
                    {repos.length === 0
                      ? 'No repositories to pick — continue to review your profile details.'
                      : selected.size === 0
                        ? 'Tip: you can continue with no repositories to import just your profile details.'
                        : `${selected.size} ${selected.size === 1 ? 'repository' : 'repositories'} will be reviewed as projects.`}
                  </p>
                  <div className={styles.saveActions}>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={backToLookup}
                      disabled={preparing}
                    >
                      Try another username
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={handleContinue}
                      disabled={preparing}
                      aria-busy={preparing || undefined}
                    >
                      {preparing ? (
                        <>
                          <span className="btn__spinner" aria-hidden="true" />
                          Fetching languages…
                        </>
                      ) : (
                        <>
                          {selected.size > 0
                            ? `Review ${selected.size} ${selected.size === 1 ? 'repository' : 'repositories'}`
                            : 'Review profile details'}
                          <ArrowRightIcon className="btn__icon" width={16} height={16} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {step === 'review' && draft && result && profile ? (
              <>
                <div className={styles.reviewTop}>
                  <div className={styles.panelHead}>
                    <h2 className={styles.panelTitle}>Review your GitHub import</h2>
                    <p className={styles.reviewSummary}>
                      @{profile.login} · {activeFields.length}{' '}
                      {activeFields.length === 1 ? 'profile detail' : 'profile details'} and{' '}
                      {draft.projects.length}{' '}
                      {draft.projects.length === 1 ? 'repository' : 'repositories'} found. Edit
                      anything that needs correcting, then tick what you want to keep.
                    </p>
                  </div>
                  <button type="button" className={styles.linkButton} onClick={startOver} disabled={saving}>
                    Start over
                  </button>
                </div>

                {warnings.length > 0 ? (
                  <div className={styles.warnings}>
                    <p className={styles.warningsTitle}>Before you save</p>
                    <ul>
                      {warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {saveError ? <FormAlert>{saveError}</FormAlert> : null}

                <ProfileForm
                  idPrefix="github-review"
                  mode="review"
                  profile={draft}
                  errors={errors}
                  selection={selection}
                  fields={activeFields}
                  sections={SECTION_KEYS}
                  fieldNotes={fieldNotes}
                  itemNotes={{ projects: projectNotes }}
                  onBasicsChange={(key, value) => {
                    setDraft((previous) => (previous ? setBasicsValue(previous, key, value) : previous));
                    setSaveError(null);
                  }}
                  onItemChange={(section, id, field, value) => {
                    setDraft((previous) =>
                      previous ? setItemValue(previous, section, id, field, value) : previous,
                    );
                    setSaveError(null);
                  }}
                  onAddItem={() => undefined}
                  onRemoveItem={() => undefined}
                  onToggleField={handleToggleField}
                  onToggleItem={handleToggleItem}
                  disabled={saving}
                />

                {activeFields.length === 0 ? (
                  <p className={styles.infoBox}>
                    <InfoIcon width={17} height={17} />
                    <span>
                      This GitHub profile does not have a public name, bio, location or website to
                      import — only the repositories you picked. Anything missing can be added in
                      the manual editor after saving.
                    </span>
                  </p>
                ) : null}

                <div className={styles.saveBar}>
                  <p className={styles.saveStatus} role="status" aria-live="polite">
                    {saving
                      ? 'Saving to your career profile…'
                      : selectedCount === 0
                        ? 'Nothing is ticked yet — tick at least one detail to import.'
                        : `${selectedCount} ${selectedCount === 1 ? 'detail' : 'details'} will be saved as confirmed by you. Existing details stay unless you ticked to replace them.`}
                  </p>
                  <div className={styles.saveActions}>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={handleBackToRepos}
                      disabled={saving}
                    >
                      Back to repositories
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={handleConfirm}
                      disabled={saving || selectedCount === 0}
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
                          Confirm and save to profile
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <aside className={styles.aside} aria-label="About GitHub imports">
            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>What is read</p>
              <p className={styles.asideValue}>Public GitHub data only</p>
              <ul className={styles.asideList}>
                <li>
                  <CheckIcon width={15} height={15} />
                  <span>Your name, username, avatar, bio, location and website link</span>
                </li>
                <li>
                  <CheckIcon width={15} height={15} />
                  <span>Descriptions, links, stars and languages of repositories you tick</span>
                </li>
                <li>
                  <CheckIcon width={15} height={15} />
                  <span>Nothing private — no sign-in, token, email or organisation data</span>
                </li>
              </ul>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>What is never done</p>
              <p className={styles.asideText}>
                No repository is added unless you tick it. Languages are kept as repository metadata
                with each project and never become skills, and nothing is saved until you confirm
                the review step.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Missing something?</p>
              <p className={styles.asideText}>
                GitHub does not know your roles, education, skills or certifications. Add them in
                the manual editor after saving, or import them from LinkedIn.
              </p>
              <div className={styles.asideLinks}>
                <Link to="/dashboard/profile/import/linkedin" className={styles.asideLink}>
                  Import from LinkedIn
                </Link>
                <Link to="/dashboard/profile/import/manual" className={styles.asideLink}>
                  Enter details manually
                </Link>
              </div>
            </div>

            <p className={styles.asideNote}>
              <InfoIcon width={16} height={16} />
              <span>
                Lookups use GitHub&rsquo;s public, unauthenticated API, which allows a limited number
                of requests per hour. If the limit is reached, wait a few minutes or enter your
                details manually.
              </span>
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

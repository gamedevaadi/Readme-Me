import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ProfileForm } from '../../components/profile/ProfileForm';
import { FormAlert } from '../../components/ui/Form';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  DocumentIcon,
  FolderIcon,
  InfoIcon,
} from '../../components/ui/Icons';
import {
  LINKEDIN_EXPORT_HELP_STEPS,
  LINKEDIN_EXPORT_SECTIONS,
  LINKEDIN_EXPORT_SUPPORTED_FILES,
  LINKEDIN_IMPORT_FIELDS,
  LINKEDIN_PDF_HELP_STEPS,
  LINKEDIN_PDF_SECTIONS,
} from '../../content/profile';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { parseLinkedInExport } from '../../lib/linkedinExport';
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
  type ProfileSource,
} from '../../lib/profileTypes';
import {
  countProfileErrors,
  hasProfileErrors,
  normalizeProfile,
  validateProfile,
} from '../../lib/profileValidation';
import styles from './ProfileImportPage.module.css';

const STEPS = ['Choose a file', 'Review and confirm'] as const;

type Tab = 'pdf' | 'zip';
type Status = 'idle' | 'reading' | 'review';

function focusFirstInvalid() {
  window.requestAnimationFrame(() => {
    const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!first) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    first.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    first.focus({ preventScroll: true });
  });
}

/**
 * LinkedIn import in two honest, file-based flavours: the "Save to PDF" profile
 * and the "Get a copy of your data" ZIP. Both are decoded in the browser, then
 * shown as an editable review before anything is saved.
 */
export function LinkedinImportPage() {
  usePageTitle('Import from LinkedIn');

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';

  const [existing, setExisting] = useState<CareerProfile | null>(null);
  const [existingStatus, setExistingStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [existingError, setExistingError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [tab, setTab] = useState<Tab>('pdf');
  const [status, setStatus] = useState<Status>('idle');
  const [readingLabel, setReadingLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState<CareerProfile | null>(null);
  const [source, setSource] = useState<ProfileSource | null>(null);
  const [fileName, setFileName] = useState('');
  const [summary, setSummary] = useState('');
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
      .catch((loadFailure: unknown) => {
        if (cancelled) return;
        setExistingError(
          loadFailure instanceof Error
            ? loadFailure.message
            : "We couldn't load your career profile. Please try again.",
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

  function chooseTab(next: Tab) {
    if (status === 'reading' || next === tab) return;
    setTab(next);
    setError(null);
  }

  function resetReview() {
    setDraft(null);
    setSource(null);
    setFileName('');
    setSummary('');
    setSelection(emptySelection());
    setWarnings([]);
    setErrors(emptyErrors());
    setSaveError(null);
    setError(null);
    setStatus('idle');
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>, kind: Tab) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !existing || status === 'reading') return;

    setError(null);
    setSaveError(null);
    setStatus('reading');
    setReadingLabel(
      kind === 'pdf' ? 'Reading your PDF in the browser…' : 'Opening your ZIP in the browser…',
    );

    try {
      const buffer = await file.arrayBuffer();
      // The PDF reader (pdf.js + its worker) is loaded on demand so it stays
      // out of the main bundle for people who never import a PDF.
      let extraction;
      if (kind === 'pdf') {
        const { extractLinkedInPdf } = await import('../../lib/linkedinPdf');
        extraction = await extractLinkedInPdf(buffer);
      } else {
        extraction = parseLinkedInExport(buffer);
      }
      const nextSource: ProfileSource = kind === 'pdf' ? 'linkedin_pdf' : 'linkedin_export';
      const nextDraft = normalizeProfile(extraction.draft);
      const nextSections = kind === 'pdf' ? LINKEDIN_PDF_SECTIONS : LINKEDIN_EXPORT_SECTIONS;
      setDraft(nextDraft);
      setSource(nextSource);
      setFileName(file.name);
      setSummary(extraction.summary);
      setWarnings(extraction.warnings);
      setSelection(
        buildInitialSelection(existing, nextDraft, {
          fields: LINKEDIN_IMPORT_FIELDS,
          sections: nextSections,
        }),
      );
      setErrors(emptyErrors());
      setStatus('review');
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : "We couldn't read that file. Check it is the file LinkedIn gave you and try again.",
      );
      setStatus('idle');
    } finally {
      input.value = '';
    }
  }

  function handleBasicsChange(key: BasicFieldKey, value: string) {
    setDraft((previous) => (previous ? setBasicsValue(previous, key, value) : previous));
    setSaveError(null);
  }

  function handleItemChange(
    section: ListSectionKey,
    id: string,
    field: string,
    value: string | boolean | string[],
  ) {
    setDraft((previous) => (previous ? setItemValue(previous, section, id, field, value) : previous));
    setSaveError(null);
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
    if (!draft || !existing || !source || saving) return;
    setSaveError(null);

    const chosen = countSelected(selection);
    if (chosen === 0) {
      setSaveError('Nothing is ticked yet. Tick at least one detail to import, or choose a different file.');
      return;
    }

    const nextErrors = validateProfile(draft, selection);
    setErrors(nextErrors);
    if (hasProfileErrors(nextErrors)) {
      const count = countProfileErrors(nextErrors);
      setSaveError(
        `${count} ${count === 1 ? 'detail needs' : 'details need'} attention before saving. Fix the highlighted ${count === 1 ? 'field' : 'fields'}, or untick anything you do not want to import.`,
      );
      focusFirstInvalid();
      return;
    }

    setSaving(true);
    try {
      const outcome = applyImport(existing, draft, selection, {
        source,
        label: source === 'linkedin_pdf' ? 'LinkedIn profile PDF' : 'LinkedIn data export',
        detail: [fileName, summary].filter(Boolean).join(' · '),
      });
      await saveCareerProfile(userId, normalizeProfile(outcome.profile));
      navigate('/dashboard/profile', { replace: true, state: { imported: 'LinkedIn' } });
    } catch (saveFailure) {
      setSaveError(
        saveFailure instanceof Error
          ? saveFailure.message
          : "We couldn't save your career profile. Please try again.",
      );
      setSaving(false);
    }
  }

  const stepIndex = status === 'review' ? 1 : 0;

  const backLink = (
    <Link to="/dashboard/profile" className={styles.back}>
      <ArrowLeftIcon width={16} height={16} />
      Career profile
    </Link>
  );

  const header = (
    <header className={styles.head}>
      <div className={styles.headCopy}>
        <p className={styles.eyebrow}>LinkedIn import</p>
        <h1 className={styles.title}>
          Import from <em className="serif-accent">LinkedIn.</em>
        </h1>
        <p className={styles.headText}>
          Upload the PDF LinkedIn saves from your profile, or the ZIP from “Get a copy of your data”.
          The file is read in your browser, everything we find is shown for you to check, and only
          what you confirm is saved to your career profile.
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

  const reading = status === 'reading';
  const activeFields: BasicFieldKey[] = draft
    ? LINKEDIN_IMPORT_FIELDS.filter((key) => draft.basics[key].trim().length > 0)
    : [];
  const activeSections =
    source === 'linkedin_pdf' ? LINKEDIN_PDF_SECTIONS : source === 'linkedin_export' ? LINKEDIN_EXPORT_SECTIONS : [];

  const conflicts = draft ? conflictingBasics(existing, draft, activeFields) : new Set<BasicFieldKey>();
  const fieldNotes: Partial<Record<BasicFieldKey, string>> = {};
  for (const key of conflicts) {
    fieldNotes[key] = `Replaces your current value: “${existing.basics[key]}”. Leave this unticked to keep what you have.`;
  }

  const itemNotes: Partial<Record<ListSectionKey, Record<string, string>>> = {};
  if (draft) {
    for (const section of activeSections) {
      for (const item of draft[section]) {
        if (hasExistingItem(existing, section, item)) {
          const perSection = itemNotes[section] ?? {};
          perSection[item.id] = 'Already in your profile — skipped by default so you do not get a duplicate.';
          itemNotes[section] = perSection;
        }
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
            {status === 'review' && draft && source ? (
              <>
                <div className={styles.reviewTop}>
                  <div className={styles.panelHead}>
                    <h2 className={styles.panelTitle}>Review your LinkedIn import</h2>
                    <p className={styles.reviewSummary}>
                      <strong>{fileName}</strong> · {summary} Compare each detail with your own
                      records, correct anything that looks off, then tick what you want to keep.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={styles.linkButton}
                    onClick={resetReview}
                    disabled={saving}
                  >
                    Choose a different file
                  </button>
                </div>

                {warnings.length > 0 ? (
                  <div className={styles.warnings}>
                    <p className={styles.warningsTitle}>Check these details</p>
                    <ul>
                      {warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {saveError ? <FormAlert>{saveError}</FormAlert> : null}

                <ProfileForm
                  idPrefix="linkedin-review"
                  mode="review"
                  profile={draft}
                  errors={errors}
                  selection={selection}
                  fields={activeFields}
                  sections={activeSections}
                  fieldNotes={fieldNotes}
                  itemNotes={itemNotes}
                  onBasicsChange={handleBasicsChange}
                  onItemChange={handleItemChange}
                  onAddItem={() => undefined}
                  onRemoveItem={() => undefined}
                  onToggleField={handleToggleField}
                  onToggleItem={handleToggleItem}
                  disabled={saving}
                />

                <p className={styles.infoBox}>
                  <InfoIcon width={17} height={17} />
                  <span>
                    LinkedIn&rsquo;s PDF and the supported export files do not include projects, and
                    some fields may not be in your file at all. Add anything missing in the manual
                    editor after saving.
                  </span>
                </p>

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
                      onClick={resetReview}
                      disabled={saving}
                    >
                      Choose a different file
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
            ) : (
              <>
                <div className={styles.panelHead}>
                  <h2 className={styles.panelTitle}>Choose what to upload</h2>
                  <p className={styles.panelText}>
                    Pick the file you already have from LinkedIn. You can import a PDF, a data
                    export, or both one after the other — each one goes through the same review
                    step.
                  </p>
                </div>

                <p className={styles.infoBox}>
                  <InfoIcon width={17} height={17} />
                  <span>
                    <strong>Direct LinkedIn sign-in is not connected.</strong> LinkedIn does not offer
                    an open API for reading full profiles, so we do not ask for your LinkedIn
                    password or scrape your profile. Import the files LinkedIn lets you download
                    instead — they are read in this browser tab and never uploaded.
                  </span>
                </p>

                <div className={styles.tabs} role="group" aria-label="LinkedIn import file type">
                  <button
                    type="button"
                    className={cx(styles.tab, tab === 'pdf' && styles.tabActive)}
                    aria-pressed={tab === 'pdf'}
                    onClick={() => chooseTab('pdf')}
                    disabled={reading}
                  >
                    <DocumentIcon width={16} height={16} />
                    Profile PDF
                  </button>
                  <button
                    type="button"
                    className={cx(styles.tab, tab === 'zip' && styles.tabActive)}
                    aria-pressed={tab === 'zip'}
                    onClick={() => chooseTab('zip')}
                    disabled={reading}
                  >
                    <FolderIcon width={16} height={16} />
                    Data export ZIP
                  </button>
                </div>

                {tab === 'pdf' ? (
                  <>
                    <ol className={styles.helpList} aria-label="How to save your LinkedIn profile as a PDF">
                      {LINKEDIN_PDF_HELP_STEPS.map((step, index) => (
                        <li key={step}>
                          <span className={styles.helpNum} aria-hidden="true">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>

                    <div className={styles.uploadBox}>
                      {error ? <FormAlert>{error}</FormAlert> : null}
                      <label htmlFor="linkedin-pdf-file" className={styles.uploadTitle}>
                        Upload your LinkedIn profile PDF
                      </label>
                      <p className={styles.uploadText}>
                        The PDF saved from your profile with More → Save to PDF. Maximum 10 MB and 30
                        pages; scanned images without selectable text cannot be read.
                      </p>
                      <input
                        id="linkedin-pdf-file"
                        type="file"
                        accept=".pdf,application/pdf"
                        className={styles.fileInput}
                        onChange={(event) => void handleFile(event, 'pdf')}
                        disabled={reading}
                        aria-describedby="linkedin-pdf-hint"
                      />
                      {reading && tab === 'pdf' ? (
                        <p className={styles.reading} role="status" aria-live="polite">
                          <span className="btn__spinner" aria-hidden="true" />
                          {readingLabel}
                        </p>
                      ) : null}
                      <p id="linkedin-pdf-hint" className={styles.fileHint}>
                        The PDF is decoded on this device. Only the details you confirm are saved to
                        your account.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <ol className={styles.helpList} aria-label="How to download your LinkedIn data export">
                      {LINKEDIN_EXPORT_HELP_STEPS.map((step, index) => (
                        <li key={step}>
                          <span className={styles.helpNum} aria-hidden="true">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>

                    <div className={styles.infoBox}>
                      <InfoIcon width={17} height={17} />
                      <div>
                        <strong>Only these five files are read from the ZIP:</strong>
                        <ul className={styles.fileList}>
                          {LINKEDIN_EXPORT_SUPPORTED_FILES.map((entry) => (
                            <li key={entry.file}>
                              <span className={styles.fileName}>{entry.file}</span>
                              <span>{entry.fills}</span>
                            </li>
                          ))}
                        </ul>
                        <p className={styles.panelText}>
                          Everything else in the archive — messages, connections, ad data, logins —
                          is ignored and never read. The ZIP is opened on this device and not
                          uploaded.
                        </p>
                      </div>
                    </div>

                    <div className={styles.uploadBox}>
                      {error ? <FormAlert>{error}</FormAlert> : null}
                      <label htmlFor="linkedin-export-file" className={styles.uploadTitle}>
                        Upload your LinkedIn data export ZIP
                      </label>
                      <p className={styles.uploadText}>
                        The ZIP from “Get a copy of your data”, uploaded unchanged. Maximum 25 MB. A
                        wrapper folder inside the ZIP is fine.
                      </p>
                      <input
                        id="linkedin-export-file"
                        type="file"
                        accept=".zip,application/zip,application/x-zip-compressed"
                        className={styles.fileInput}
                        onChange={(event) => void handleFile(event, 'zip')}
                        disabled={reading}
                        aria-describedby="linkedin-export-hint"
                      />
                      {reading && tab === 'zip' ? (
                        <p className={styles.reading} role="status" aria-live="polite">
                          <span className="btn__spinner" aria-hidden="true" />
                          {readingLabel}
                        </p>
                      ) : null}
                      <p id="linkedin-export-hint" className={styles.fileHint}>
                        Columns LinkedIn does not include, or rows it leaves blank, stay blank here —
                        nothing is filled in for you.
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <aside className={styles.aside} aria-label="About LinkedIn imports">
            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Why a file, not a sign-in</p>
              <p className={styles.asideValue}>No password, no scraping</p>
              <p className={styles.asideText}>
                We are not connected to LinkedIn&rsquo;s sign-in or partner APIs. Instead of asking
                for your password or scraping your profile, we read the PDF or data export you
                download yourself from LinkedIn. Nothing is requested from LinkedIn on your behalf.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>What can be filled in</p>
              <p className={styles.asideText}>
                <strong>Profile PDF:</strong> name, headline, location, summary, profile URL,
                experience, education, top skills and certifications.
              </p>
              <p className={styles.asideText}>
                <strong>Data export ZIP:</strong> the same sections from Profile.csv, Positions.csv,
                Education.csv, Skills.csv and Certifications.csv.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Verify before saving</p>
              <p className={styles.asideText}>
                PDF layouts vary, so reading a PDF is best-effort: check that each job title,
                company and date landed in the right field. Everything stays editable until you
                confirm, and nothing is saved before then.
              </p>
            </div>

            <div className={styles.asideBlock}>
              <p className={styles.asideLabel}>Missing something?</p>
              <p className={styles.asideText}>
                LinkedIn files do not include projects, and some exports leave fields blank. Fill
                gaps in by hand or add GitHub repositories as projects.
              </p>
              <div className={styles.asideLinks}>
                <Link to="/dashboard/profile/import/manual" className={styles.asideLink}>
                  Enter details manually
                </Link>
                <Link to="/dashboard/profile/import/github" className={styles.asideLink}>
                  Import from GitHub
                </Link>
              </div>
            </div>

            <p className={styles.asideNote}>
              <InfoIcon width={16} height={16} />
              <span>
                Your file stays in this browser tab while it is read. Only the details you tick and
                confirm are saved to your account.
              </span>
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

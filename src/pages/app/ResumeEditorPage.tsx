import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ResumeDetailsFields } from '../../components/resumes/ResumeDetailsFields';
import { ResumeDocumentEditor } from '../../components/resumes/ResumeDocumentEditor';
import { ResumePreview } from '../../components/resumes/ResumePreview';
import { FormAlert } from '../../components/ui/Form';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  DocumentIcon,
  DownloadIcon,
  StoryIcon,
} from '../../components/ui/Icons';
import { getTemplate, TEMPLATES } from '../../content/landing';
import { getStatusMeta } from '../../content/resumes';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import type { Json, ResumeRow, ResumeStatus } from '../../lib/database.types';
import { getCareerProfile } from '../../lib/profile';
import { downloadResumePdf } from '../../lib/resumePdf';
import {
  generateResumeDocument,
  resumeDocumentFromJson,
  resumeHasContent,
} from '../../lib/resumeDocument';
import {
  EMPTY_RESUME_DETAILS,
  hasErrors,
  validateResumeDetails,
  type ResumeDetailsErrors,
} from '../../lib/resumeForm';
import {
  detailsFromRow,
  getResume,
  saveResumeDocument,
  type ResumeDetails,
} from '../../lib/resumes';
import {
  emptyProfile,
  hasProfileContent,
  type CareerProfile,
} from '../../lib/profileTypes';
import type { ResumeDocument } from '../../lib/resumeTypes';
import styles from './ResumeEditorPage.module.css';

type LoadStatus = 'loading' | 'ready' | 'missing' | 'error';

function sameDetails(a: ResumeDetails, b: ResumeDetails): boolean {
  return (
    a.title.trim() === b.title.trim() &&
    a.targetRole.trim() === b.targetRole.trim() &&
    a.templateId === b.templateId
  );
}

function documentKey(document: ResumeDocument | null): string {
  return document ? JSON.stringify(document) : '';
}

function safeFilename(value: string): string {
  const clean = value
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'resume';
}

/**
 * Split-screen resume workspace: the structured document editor on the left,
 * the live A4 preview, page count, template choice and PDF download on the
 * right. The document is generated from the career profile the first time and
 * then stored in `resumes.content`.
 */
export function ResumeEditorPage() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const { user } = useAuth();
  const location = useLocation();
  const justCreated = Boolean((location.state as { newlyCreated?: boolean } | null)?.newlyCreated);

  const userId = user?.id ?? '';
  const userEmail = user?.email ?? '';

  const [resume, setResume] = useState<ResumeRow | null>(null);
  const [profile, setProfile] = useState<CareerProfile>(emptyProfile);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [details, setDetails] = useState<ResumeDetails>(EMPTY_RESUME_DETAILS);
  const [savedDetails, setSavedDetails] = useState<ResumeDetails>(EMPTY_RESUME_DETAILS);
  const [document, setDocument] = useState<ResumeDocument | null>(null);
  const [initialDocument, setInitialDocument] = useState<ResumeDocument | null>(null);
  const [savedDocument, setSavedDocument] = useState<ResumeDocument | null>(null);
  const [generatedDraft, setGeneratedDraft] = useState(false);

  const [errors, setErrors] = useState<ResumeDetailsErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [pageCount, setPageCount] = useState(1);
  const paperRef = useRef<HTMLElement>(null);

  usePageTitle(resume ? `Edit ${resume.title}` : 'Edit resume');

  useEffect(() => {
    if (!userId || !resumeId) return;
    let cancelled = false;

    Promise.all([
      getResume(userId, resumeId),
      getCareerProfile(userId).catch(() => null),
    ])
      .then(([row, loadedProfile]) => {
        if (cancelled) return;
        if (!row) {
          setLoadStatus('missing');
          return;
        }
        const nextProfile = loadedProfile ?? emptyProfile();
        const parsed = resumeDocumentFromJson(row.content);
        const generated = generateResumeDocument(nextProfile, {
          email: userEmail,
          targetRole: row.target_role ?? '',
        });
        const nextDocument = parsed ?? generated;
        const loadedDetails = detailsFromRow(row);

        setResume(row);
        setProfile(nextProfile);
        setDetails(loadedDetails);
        setSavedDetails(loadedDetails);
        setDocument(nextDocument);
        setInitialDocument(nextDocument);
        setSavedDocument(parsed);
        setGeneratedDraft(!parsed);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "We couldn't load that resume. Please try again.",
        );
        setLoadStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, resumeId, reloadKey, userEmail]);

  const dirty =
    loadStatus === 'ready' &&
    (!sameDetails(details, savedDetails) || documentKey(document) !== documentKey(savedDocument));

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Measure the continuous A4 preview to report a realistic page count.
  useEffect(() => {
    const element = paperRef.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      if (!width) return;
      const pageHeight = width * (297 / 210);
      const pages = Math.max(1, Math.ceil(element.scrollHeight / pageHeight - 0.02));
      setPageCount(pages);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [document, details.templateId]);

  function retryLoad() {
    setLoadStatus('loading');
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function handleReset() {
    setDetails(savedDetails);
    setDocument(savedDocument ?? initialDocument);
    setErrors({});
    setSaveError(null);
  }

  function handleRegenerate() {
    const ok = window.confirm(
      'Replace this resume with a fresh draft from your career profile? Any edits in this document will be lost.',
    );
    if (!ok) return;
    const generated = generateResumeDocument(profile, {
      email: userEmail,
      targetRole: details.targetRole,
    });
    setDocument(generated);
    setInitialDocument(generated);
    setGeneratedDraft(true);
    setSaveError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resume || !userId || !document || saving) return;

    const nextErrors = validateResumeDetails(details);
    setErrors(nextErrors);
    setSaveError(null);
    if (hasErrors(nextErrors)) return;

    setSaving(true);
    try {
      const status: ResumeStatus = resumeHasContent(document) ? 'in_progress' : 'draft';
      const updated = await saveResumeDocument(
        userId,
        resume.id,
        details,
        document as unknown as Json,
        status,
      );
      const normalized = detailsFromRow(updated);
      setResume(updated);
      setDetails(normalized);
      setSavedDetails(normalized);
      setSavedDocument(document);
      setGeneratedDraft(false);
      setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "We couldn't save your resume. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDownload() {
    if (!document) return;
    const name = safeFilename(
      document.contact.fullName || resume?.title || 'resume',
    );
    downloadResumePdf(document, details.templateId, `${name}-resume.pdf`);
  }

  if (loadStatus === 'loading') {
    return (
      <div className={styles.page}>
        <div className="container">
          <div className={styles.loadingCard} role="status" aria-live="polite">
            <span className="btn__spinner" aria-hidden="true" />
            <span>Loading your resume…</span>
          </div>
        </div>
      </div>
    );
  }

  if (loadStatus === 'error') {
    return (
      <div className={styles.page}>
        <div className="container">
          <Link to="/dashboard" className={styles.back}>
            <ArrowLeftIcon width={16} height={16} />
            All resumes
          </Link>
          <div className={styles.stateCard} role="alert">
            <span className={cx(styles.stateMark, styles.stateMarkError)} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>We couldn&rsquo;t load that resume</h1>
            <p className={styles.stateText}>
              {loadError ?? "We couldn't load that resume. Please try again."}
            </p>
            <button type="button" className="btn btn--secondary" onClick={retryLoad}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loadStatus === 'missing' || !resume) {
    return (
      <div className={styles.page}>
        <div className="container">
          <Link to="/dashboard" className={styles.back}>
            <ArrowLeftIcon width={16} height={16} />
            All resumes
          </Link>
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateMark} aria-hidden="true">
              <DocumentIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>We couldn&rsquo;t find that resume</h1>
            <p className={styles.stateText}>
              It may have been deleted, or the link belongs to a different account. Head back to
              your dashboard to see the resumes saved to this account.
            </p>
            <Link to="/dashboard" className="btn btn--primary">
              Back to your resumes
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const template = getTemplate(details.templateId);
  const statusMeta = getStatusMeta(resume.status);

  return (
    <div className={styles.page}>
      <div className="container">
        <Link to="/dashboard" className={styles.back}>
          <ArrowLeftIcon width={16} height={16} />
          All resumes
        </Link>

        <header className={styles.head}>
          <div className={styles.headCopy}>
            <p className={styles.eyebrow}>
              {template.index} — {template.name} template
            </p>
            <h1 className={styles.title}>
              Edit <em className="serif-accent">resume.</em>
            </h1>
            <p className={styles.headText}>
              Build the resume for <strong>{resume.title}</strong> on the left and watch the A4
              preview update on the right. Everything you save stays in your account.
            </p>
          </div>
          <span
            className={cx(
              styles.statusBadge,
              resume.status === 'ready' && styles.statusReady,
              resume.status === 'in_progress' && styles.statusProgress,
            )}
          >
            {statusMeta.label}
          </span>
        </header>

        <div className={styles.workspace}>
          <div className={styles.editorColumn}>
            {justCreated && !savedAt ? (
              <FormAlert tone="success" title="Resume created">
                &ldquo;{resume.title}&rdquo; is saved in your dashboard. Its first draft is built
                from your career profile below.
              </FormAlert>
            ) : null}

            {generatedDraft ? (
              <FormAlert tone="info" title="First draft generated">
                This resume was generated from your career profile. Review every line, improve the
                wording where you want, then save it.
              </FormAlert>
            ) : null}

            {!hasProfileContent(profile) ? (
              <FormAlert tone="info" title="Your career profile is empty">
                You can still type everything here, or fill the profile first from the{' '}
                <Link to="/dashboard/profile/interview">career interview</Link> or{' '}
                <Link to="/dashboard/profile/import/manual">manual editor</Link>.
              </FormAlert>
            ) : null}

            {saveError ? <FormAlert>{saveError}</FormAlert> : null}

            <form className={styles.editorForm} onSubmit={handleSubmit} noValidate>
              <fieldset className={styles.fieldset} disabled={saving}>
                <legend className={styles.legend}>Resume details</legend>
                <div className={styles.fields}>
                  <ResumeDetailsFields
                    idPrefix="edit-resume"
                    value={details}
                    errors={errors}
                    showTemplate={false}
                    onChange={(next) => {
                      setDetails(next);
                      setSaveError(null);
                    }}
                    onFieldChange={(field) => {
                      if (field === 'title' || field === 'targetRole') {
                        setErrors((previous) => ({ ...previous, [field]: undefined }));
                      }
                    }}
                  />
                </div>
              </fieldset>

              {document ? (
                <ResumeDocumentEditor document={document} onChange={setDocument} />
              ) : null}

              <div className={styles.saveBar}>
                <p className={styles.saveStatus} role="status" aria-live="polite">
                  {saving
                    ? 'Saving…'
                    : dirty
                      ? 'You have unsaved changes.'
                      : savedAt
                        ? `Saved at ${savedAt}.`
                        : 'All changes saved.'}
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
                    type="button"
                    className="btn btn--secondary"
                    onClick={handleRegenerate}
                    disabled={saving}
                  >
                    Regenerate draft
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
                        Save resume
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>

            {document && resumeHasContent(document) ? (
              <div className={styles.portfolioCallout}>
                <div>
                  <p className={styles.portfolioLabel}>Portfolio website</p>
                  <p className={styles.portfolioText}>
                    Turn this profile into a public site with its own address, themes and
                    section controls.
                  </p>
                </div>
                <Link to="/dashboard/portfolio" className="btn btn--secondary btn--sm">
                  <StoryIcon width={16} height={16} />
                  Create portfolio website
                </Link>
              </div>
            ) : null}
          </div>

          <aside className={styles.previewColumn} aria-label="Live preview and export">
            <div className={styles.previewToolbar}>
              <div className={styles.templateBlock}>
                <p className={styles.previewLabel}>Template</p>
                <div className={styles.templateGrid} role="group" aria-label="Resume template">
                  {TEMPLATES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={cx(
                        styles.templateButton,
                        details.templateId === option.id && styles.templateButtonActive,
                      )}
                      aria-pressed={details.templateId === option.id}
                      onClick={() => setDetails((previous) => ({ ...previous, templateId: option.id }))}
                    >
                      <span className={styles.templateIndex}>{option.index}</span>
                      <span className={styles.templateName}>{option.name}</span>
                      <span className={styles.templateTagline}>{option.tagline}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.exportBar}>
                <p className={styles.pageCount} aria-live="polite">
                  <strong>{pageCount}</strong> {pageCount === 1 ? 'page' : 'pages'} · A4
                </p>
                <button type="button" className="btn btn--primary btn--sm" onClick={handleDownload}>
                  <DownloadIcon width={16} height={16} />
                  Download PDF
                </button>
              </div>
            </div>

            <div className={styles.previewStage}>
              {document ? (
                <ResumePreview
                  document={document}
                  templateId={details.templateId}
                  paperRef={paperRef}
                />
              ) : null}
            </div>

            <p className={styles.previewNote}>
              The PDF uses real A4 pages, selectable text, page breaks and clickable links. Template
              typography changes the document style; the content stays yours.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

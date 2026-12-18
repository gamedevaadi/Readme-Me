import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ProfileCallout } from '../../components/profile/ProfileCallout';
import { CreateResumeModal } from '../../components/resumes/CreateResumeModal';
import { DeleteResumeDialog } from '../../components/resumes/DeleteResumeDialog';
import { AlertIcon, CloseIcon, CopyIcon, DocumentIcon, PencilIcon, PlusIcon, TrashIcon } from '../../components/ui/Icons';
import { formatResumeDate, getStatusMeta } from '../../content/resumes';
import { getTemplate } from '../../content/landing';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import type { ResumeRow } from '../../lib/database.types';
import { duplicateResume, listResumes } from '../../lib/resumes';
import { getFirstName } from '../../lib/user';
import styles from './DashboardPage.module.css';

const LOAD_FALLBACK = "We couldn't load your resumes. Please try again.";
const SKELETON_CARDS = ['one', 'two', 'three'] as const;

export function DashboardPage() {
  usePageTitle('Dashboard');

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';
  const firstName = getFirstName(user);
  const email = user?.email ?? '';

  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ResumeRow | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Load the signed-in user's resumes. RLS scopes the query on the server; the
  // explicit user_id filter keeps the intent clear in the client too.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    listResumes(userId)
      .then((rows) => {
        if (cancelled) return;
        setResumes(rows);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : LOAD_FALLBACK);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  function retryLoad() {
    setLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function handleCreated(resume: ResumeRow) {
    setCreateOpen(false);
    navigate(`/dashboard/resumes/${resume.id}/edit`, { state: { newlyCreated: true } });
  }

  function handleDeleted(resume: ResumeRow) {
    setPendingDelete(null);
    setResumes((previous) => previous.filter((item) => item.id !== resume.id));
    setNotice(`Deleted “${resume.title}”.`);
  }

  async function handleDuplicate(resume: ResumeRow) {
    if (!userId || duplicatingId) return;

    setDuplicatingId(resume.id);
    setNotice(null);
    setCardErrors((previous) => {
      if (!(resume.id in previous)) return previous;
      const next = { ...previous };
      delete next[resume.id];
      return next;
    });

    try {
      const copy = await duplicateResume(resume);
      setResumes((previous) => [copy, ...previous]);
      setNotice(`Duplicated “${resume.title}” as “${copy.title}”.`);
    } catch (error) {
      setCardErrors((previous) => ({
        ...previous,
        [resume.id]:
          error instanceof Error ? error.message : "We couldn't duplicate that resume. Please try again.",
      }));
    } finally {
      setDuplicatingId(null);
    }
  }

  const countLabel = loading || loadError ? null : `${resumes.length} ${resumes.length === 1 ? 'resume' : 'resumes'}`;

  return (
    <div className={styles.page}>
      <div className="container">
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Your workspace</p>
            <h1 className={styles.title}>
              {firstName ? (
                <>
                  Welcome back, <em className="serif-accent">{firstName}.</em>
                </>
              ) : (
                <>
                  Welcome <em className="serif-accent">back.</em>
                </>
              )}
            </h1>
            <p className={styles.heroText}>
              {email ? (
                <>
                  Signed in as <strong>{email}</strong>.{' '}
                </>
              ) : null}
              Create a new resume, pick up a draft, or start a fresh version from one you already
              have.
            </p>
          </div>

          <div className={styles.heroActions}>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => {
                setNotice(null);
                setCreateOpen(true);
              }}
            >
              <PlusIcon width={18} height={18} />
              New resume
            </button>
            <p className={styles.heroHint}>Saved to your account — visible only to you.</p>
          </div>
        </header>

        <ProfileCallout />

        <section className={styles.resumes} aria-labelledby="resumes-heading">
          <div className={styles.sectionHead}>
            <h2 id="resumes-heading" className={styles.sectionTitle}>
              Your resumes
            </h2>
            {countLabel ? <p className={styles.count}>{countLabel}</p> : null}
          </div>

          {notice ? (
            <div className={styles.notice} role="status">
              <span>{notice}</span>
              <button
                type="button"
                className={styles.noticeClose}
                onClick={() => setNotice(null)}
                aria-label="Dismiss message"
              >
                <CloseIcon width={16} height={16} />
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className={styles.grid} role="status" aria-live="polite">
              <span className="sr-only">Loading your resumes…</span>
              {SKELETON_CARDS.map((key) => (
                <div key={key} className={styles.skeletonCard} aria-hidden="true">
                  <span className={cx(styles.bone, styles.boneShort)} />
                  <span className={cx(styles.bone, styles.boneTitle)} />
                  <span className={cx(styles.bone, styles.boneLine)} />
                  <span className={cx(styles.bone, styles.boneMeta)} />
                  <span className={cx(styles.bone, styles.boneButton)} />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className={styles.stateCard} role="alert">
              <span className={styles.stateMarkError} aria-hidden="true">
                <AlertIcon width={22} height={22} />
              </span>
              <h3 className={styles.stateTitle}>We couldn&rsquo;t load your resumes</h3>
              <p className={styles.stateText}>{loadError}</p>
              <button type="button" className="btn btn--secondary" onClick={retryLoad}>
                Try again
              </button>
            </div>
          ) : resumes.length === 0 ? (
            <div className={styles.empty}>
              <span className={styles.emptyMark} aria-hidden="true">
                <DocumentIcon width={26} height={26} />
              </span>
              <p className={styles.emptyEyebrow}>A clean slate</p>
              <h3 className={styles.emptyTitle}>
                Your next opportunity <em className="serif-accent">starts here.</em>
              </h3>
              <p className={styles.emptyText}>
                Let&rsquo;s create your first professional resume. Give it a working title and
                choose one of five editorial templates — it takes less than a minute.
              </p>
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => setCreateOpen(true)}
              >
                <PlusIcon width={18} height={18} />
                Create your first resume
              </button>
              <p className={styles.emptyNote}>
                Nothing is pre-filled and no sample records are added. Everything in your dashboard
                is yours.
              </p>
            </div>
          ) : (
            <ul className={styles.grid}>
              {resumes.map((resume) => {
                const status = getStatusMeta(resume.status);
                const template = getTemplate(resume.template_id);
                const cardError = cardErrors[resume.id];
                const duplicating = duplicatingId === resume.id;
                const titleId = `resume-${resume.id}-title`;

                return (
                  <li key={resume.id}>
                    <article className={styles.card} aria-labelledby={titleId}>
                      <div className={styles.cardTop}>
                        <span className={styles.cardMark} aria-hidden="true">
                          <DocumentIcon width={19} height={19} />
                        </span>
                        <span
                          className={cx(
                            styles.status,
                            resume.status === 'ready' && styles.statusReady,
                            resume.status === 'in_progress' && styles.statusProgress,
                          )}
                        >
                          {status.label}
                        </span>
                      </div>

                      <div className={styles.cardBody}>
                        <p className={styles.cardTemplate}>
                          <span>{template.index}</span>
                          {template.name}
                        </p>
                        <h3 id={titleId} className={styles.cardTitle}>
                          {resume.title}
                        </h3>
                        <p className={styles.cardRole}>
                          {resume.target_role ? (
                            <>
                              For <span>{resume.target_role}</span>
                            </>
                          ) : (
                            'No target role set'
                          )}
                        </p>
                      </div>

                      <dl className={styles.cardMeta}>
                        <div>
                          <dt>Created</dt>
                          <dd>
                            <time dateTime={resume.created_at}>
                              {formatResumeDate(resume.created_at)}
                            </time>
                          </dd>
                        </div>
                        <div>
                          <dt>Last updated</dt>
                          <dd>
                            <time dateTime={resume.updated_at}>
                              {formatResumeDate(resume.updated_at)}
                            </time>
                          </dd>
                        </div>
                      </dl>

                      {cardError ? (
                        <p className={styles.cardError} role="alert">
                          <AlertIcon width={15} height={15} />
                          <span>{cardError}</span>
                        </p>
                      ) : null}

                      <div className={styles.cardActions}>
                        <Link
                          to={`/dashboard/resumes/${resume.id}/edit`}
                          className={cx('btn btn--secondary btn--sm', styles.editButton)}
                        >
                          <PencilIcon width={15} height={15} />
                          Edit
                        </Link>
                        <button
                          type="button"
                          className={styles.cardAction}
                          onClick={() => handleDuplicate(resume)}
                          disabled={duplicatingId !== null}
                          aria-label={`Duplicate ${resume.title}`}
                          aria-busy={duplicating || undefined}
                        >
                          {duplicating ? (
                            <span className="btn__spinner" aria-hidden="true" />
                          ) : (
                            <CopyIcon width={16} height={16} />
                          )}
                          <span>{duplicating ? 'Duplicating…' : 'Duplicate'}</span>
                        </button>
                        <button
                          type="button"
                          className={cx(styles.cardAction, styles.cardActionDanger)}
                          onClick={() => {
                            setNotice(null);
                            setPendingDelete(resume);
                          }}
                          disabled={duplicatingId !== null}
                          aria-label={`Delete ${resume.title}`}
                        >
                          <TrashIcon width={16} height={16} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {createOpen && userId ? (
        <CreateResumeModal
          userId={userId}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {pendingDelete && userId ? (
        <DeleteResumeDialog
          resume={pendingDelete}
          userId={userId}
          onClose={() => setPendingDelete(null)}
          onDeleted={handleDeleted}
        />
      ) : null}
    </div>
  );
}

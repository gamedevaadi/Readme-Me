import { useState } from 'react';
import type { ResumeRow } from '../../lib/database.types';
import { deleteResume } from '../../lib/resumes';
import { FormAlert } from '../ui/Form';
import { TrashIcon } from '../ui/Icons';
import { Modal, ModalCloseButton } from '../ui/Modal';
import styles from './ResumeDialog.module.css';

interface DeleteResumeDialogProps {
  resume: ResumeRow;
  userId: string;
  onClose: () => void;
  onDeleted: (resume: ResumeRow) => void;
}

/** Confirmation step before a resume is permanently removed from the account. */
export function DeleteResumeDialog({ resume, userId, onClose, onDeleted }: DeleteResumeDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteResume(userId, resume.id);
      onDeleted(resume);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "We couldn't delete that resume. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Modal onClose={busy ? () => undefined : onClose} labelledBy="delete-resume-title" size="sm">
      <ModalCloseButton onClick={busy ? () => undefined : onClose} label="Close dialog" />
      <div className={styles.dangerHead}>
        <span className={styles.dangerMark} aria-hidden="true">
          <TrashIcon width={20} height={20} />
        </span>
        <div className={styles.head}>
          <p className={styles.eyebrow}>Delete resume</p>
          <h2 id="delete-resume-title" className={styles.title}>
            Delete <em className="serif-accent">&ldquo;{resume.title}&rdquo;?</em>
          </h2>
        </div>
      </div>

      <p className={styles.dangerBody}>
        <strong>This can&rsquo;t be undone.</strong> The resume, its template choice and its saved
        details will be permanently removed from your account. Any duplicate you made is kept.
      </p>

      {error ? (
        <div className={styles.dangerAlert}>
          <FormAlert>{error}</FormAlert>
        </div>
      ) : null}

      <div className={styles.actions} style={{ marginTop: '1.5rem' }}>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy} autoFocus>
          Keep resume
        </button>
        <button
          type="button"
          className="btn btn--danger"
          onClick={handleDelete}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? (
            <>
              <span className="btn__spinner" aria-hidden="true" />
              Deleting…
            </>
          ) : (
            'Delete resume'
          )}
        </button>
      </div>
    </Modal>
  );
}

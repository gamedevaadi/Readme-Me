import { useState, type FormEvent } from 'react';
import type { ResumeRow } from '../../lib/database.types';
import {
  EMPTY_RESUME_DETAILS,
  hasErrors,
  validateResumeDetails,
  type ResumeDetailsErrors,
} from '../../lib/resumeForm';
import { createResume, type ResumeDetails } from '../../lib/resumes';
import { FormAlert } from '../ui/Form';
import { InfoIcon } from '../ui/Icons';
import { Modal, ModalCloseButton } from '../ui/Modal';
import { ResumeDetailsFields } from './ResumeDetailsFields';
import styles from './ResumeDialog.module.css';

interface CreateResumeModalProps {
  userId: string;
  onClose: () => void;
  onCreated: (resume: ResumeRow) => void;
}

/**
 * "New resume" dialog. Creates a real row in `public.resumes` owned by the
 * signed-in user — nothing is added to the dashboard until the database has
 * accepted it.
 */
export function CreateResumeModal({ userId, onClose, onCreated }: CreateResumeModalProps) {
  const [details, setDetails] = useState<ResumeDetails>(EMPTY_RESUME_DETAILS);
  const [errors, setErrors] = useState<ResumeDetailsErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const nextErrors = validateResumeDetails(details);
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) return;

    setBusy(true);
    try {
      const resume = await createResume(userId, details);
      onCreated(resume);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "We couldn't create that resume. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={busy ? () => undefined : onClose}
      labelledBy="create-resume-dialog-title"
      size="md"
    >
      <ModalCloseButton onClick={busy ? () => undefined : onClose} label="Close dialog" />
      <div className={styles.head}>
        <p className={styles.eyebrow}>New resume</p>
        <h2 id="create-resume-dialog-title" className={styles.title}>
          Start with a <em className="serif-accent">working title.</em>
        </h2>
        <p className={styles.intro}>
          Give this resume a name, say which role it&rsquo;s for and pick a template. You can
          change any of these later.
        </p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <ResumeDetailsFields
          idPrefix="create-resume"
          value={details}
          errors={errors}
          onChange={setDetails}
          onFieldChange={(field) => {
            if (field === 'title' || field === 'targetRole') {
              setErrors((previous) => ({ ...previous, [field]: undefined }));
            }
          }}
          disabled={busy}
        />

        <p className={styles.note}>
          <InfoIcon width={16} height={16} />
          <span>
            This saves the resume&rsquo;s details to your account as a draft. Writing the content
            with the conversational builder arrives in the next milestone.
          </span>
        </p>

        <div className={styles.actions}>
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? (
              <>
                <span className="btn__spinner" aria-hidden="true" />
                Creating…
              </>
            ) : (
              'Create resume'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

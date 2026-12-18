import { useEffect, useRef } from 'react';
import type { Template } from '../../content/landing';
import { CloseIcon } from '../ui/Icons';
import { TemplatePreview } from './TemplatePreview';
import styles from './TemplateDialog.module.css';

interface TemplateDialogProps {
  template: Template;
  onClose: () => void;
}

/**
 * Native <dialog> preview. The browser handles focus trapping, Escape and
 * focus restoration; we only lock background scrolling while it is open.
 */
export function TemplateDialog({ template, onClose }: TemplateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="template-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={styles.inner}>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Close template preview"
        >
          <CloseIcon width={20} height={20} />
        </button>

        <div className={styles.previewPane}>
          <div className={styles.previewFrame}>
            <TemplatePreview templateId={template.id} />
          </div>
          <p className={styles.previewCaption}>Sample content · A4 proportion</p>
        </div>

        <div className={styles.info}>
          <p className={styles.index}>Template {template.index} / 05</p>
          <h2 id="template-dialog-title" className={styles.name}>
            {template.name}
          </h2>
          <p className={styles.tagline}>{template.tagline}</p>
          <p className={styles.desc}>{template.description}</p>

          <dl className={styles.facts}>
            <div>
              <dt>Best for</dt>
              <dd>{template.bestFor}</dd>
            </div>
            <div>
              <dt>Shown with</dt>
              <dd>Sample content, for layout preview only</dd>
            </div>
          </dl>

          <p className={styles.note}>
            Choosing and editing templates is not available yet. It will open up with the resume
            workspace.
          </p>

          <button type="button" className={`btn btn--secondary ${styles.back}`} onClick={onClose}>
            Back to templates
          </button>
        </div>
      </div>
    </dialog>
  );
}

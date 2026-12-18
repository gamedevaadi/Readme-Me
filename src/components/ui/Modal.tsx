import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { CloseIcon } from './Icons';
import styles from './Modal.module.css';

type ModalSize = 'sm' | 'md' | 'lg';

interface ModalProps {
  onClose: () => void;
  labelledBy: string;
  size?: ModalSize;
  children: ReactNode;
}

/**
 * Native <dialog> modal. The browser supplies the focus trap, Escape handling
 * and focus restoration; this wrapper opens it, locks background scrolling
 * and closes on a backdrop click.
 */
export function Modal({ onClose, labelledBy, size = 'md', children }: ModalProps) {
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
      className={cx(styles.dialog, styles[size])}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={styles.panel}>{children}</div>
    </dialog>
  );
}

interface ModalCloseButtonProps {
  onClick: () => void;
  label: string;
}

export function ModalCloseButton({ onClick, label }: ModalCloseButtonProps) {
  return (
    <button type="button" className={styles.close} onClick={onClick} aria-label={label}>
      <CloseIcon width={20} height={20} />
    </button>
  );
}

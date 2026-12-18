import {
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from '../../lib/cx';
import { AlertIcon, CheckIcon, ChevronDownIcon, EyeIcon, EyeOffIcon, InfoIcon } from './Icons';
import styles from './Form.module.css';

type NativeInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'>;

export interface TextFieldProps extends NativeInputProps {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
  trailing?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
}

/** Labelled text input with hint / error wiring for assistive technology. */
export function TextField({
  id,
  label,
  error,
  hint,
  optional,
  trailing,
  inputRef,
  ...input
}: TextFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        <span>{label}</span>
        {optional ? <span className={styles.optional}>Optional</span> : null}
      </label>
      <div className={styles.control}>
        <input
          {...input}
          ref={inputRef}
          id={id}
          className={cx(styles.input, trailing ? styles.inputWithTrailing : undefined)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <AlertIcon width={14} height={14} />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type NativeTextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'>;

export interface TextAreaFieldProps extends NativeTextAreaProps {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
}

/** Labelled multi-line input, styled to match TextField. */
export function TextAreaField({
  id,
  label,
  error,
  hint,
  optional,
  rows = 4,
  ...textarea
}: TextAreaFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        <span>{label}</span>
        {optional ? <span className={styles.optional}>Optional</span> : null}
      </label>
      <textarea
        {...textarea}
        id={id}
        rows={rows}
        className={cx(styles.input, styles.textarea)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <AlertIcon width={14} height={14} />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type PasswordFieldProps = Omit<TextFieldProps, 'trailing' | 'type'>;

/** Password input with a show / hide toggle. */
export function PasswordField({ id, label, error, hint, optional, ...input }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...input}
      id={id}
      label={label}
      error={error}
      hint={hint}
      optional={optional}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className={styles.toggle}
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? (
            <EyeOffIcon width={17} height={17} />
          ) : (
            <EyeIcon width={17} height={17} />
          )}
          <span aria-hidden="true">{visible ? 'Hide' : 'Show'}</span>
        </button>
      }
    />
  );
}

type NativeSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className'>;

export interface SelectFieldProps extends NativeSelectProps {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}

/** Labelled native select, styled to match TextField. */
export function SelectField({
  id,
  label,
  error,
  hint,
  optional,
  children,
  ...select
}: SelectFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        <span>{label}</span>
        {optional ? <span className={styles.optional}>Optional</span> : null}
      </label>
      <div className={styles.control}>
        <select
          {...select}
          id={id}
          className={cx(styles.input, styles.select)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        >
          {children}
        </select>
        <ChevronDownIcon className={styles.chevron} width={18} height={18} />
      </div>
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <AlertIcon width={14} height={14} />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type AlertTone = 'error' | 'success' | 'info';

interface FormAlertProps {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
}

/** Inline status / error banner used above forms and inside dialogs. */
export function FormAlert({ tone = 'error', title, children }: FormAlertProps) {
  const Icon = tone === 'error' ? AlertIcon : tone === 'success' ? CheckIcon : InfoIcon;

  return (
    <div
      className={cx(
        styles.alert,
        tone === 'error' && styles.alertError,
        tone === 'success' && styles.alertSuccess,
        tone === 'info' && styles.alertInfo,
      )}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon width={17} height={17} className={styles.alertIcon} />
      <div className={styles.alertText}>
        {title ? <p className={styles.alertTitle}>{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

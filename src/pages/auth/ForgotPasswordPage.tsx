import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { AuthShell } from '../../components/auth/AuthShell';
import { FormAlert, TextField } from '../../components/ui/Form';
import { ArrowLeftIcon, ArrowRightIcon, MailIcon } from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { isSupabaseConfigured } from '../../lib/supabase';
import { validateEmail } from '../../lib/validation';
import styles from './auth.module.css';

export function ForgotPasswordPage() {
  usePageTitle('Reset your password');

  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const disabled = busy || !isSupabaseConfigured;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;

    const nextError = validateEmail(email);
    setError(nextError);
    setFormError(null);
    if (nextError) return;

    setBusy(true);
    const result = await requestPasswordReset(email);
    setBusy(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }

    // Neutral confirmation: it does not reveal whether an account exists.
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <AuthShell>
        <div className={styles.statusCard}>
          <span className={styles.statusMark} aria-hidden="true">
            <MailIcon width={22} height={22} />
          </span>
          <div className={styles.head}>
            <p className={styles.eyebrow}>Check your inbox</p>
            <h1 className={styles.title}>
              Reset link <em className="serif-accent">on its way.</em>
            </h1>
            <p className={styles.intro}>
              If an account exists for <strong>{sentTo}</strong>, we&rsquo;ve sent an email with a
              link to choose a new password. The link expires after a short time and can only be
              used once.
            </p>
            <p className={styles.footnote}>
              Can&rsquo;t see it? Check your spam or promotions folder, or make sure the address is
              spelled correctly.
            </p>
          </div>
          <div className={styles.statusActions}>
            <Link to="/sign-in" className="btn btn--primary btn--block">
              Back to sign in
              <ArrowRightIcon className="btn__icon" />
            </Link>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                setSentTo(null);
                window.requestAnimationFrame(() => emailRef.current?.focus());
              }}
            >
              Use a different email
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className={styles.head}>
        <p className={styles.eyebrow}>Forgot password</p>
        <h1 className={styles.title}>
          Let&rsquo;s get you <em className="serif-accent">back in.</em>
        </h1>
        <p className={styles.intro}>
          Enter the email address linked to your account and we&rsquo;ll send you a link to choose
          a new password.
        </p>
      </div>

      {!isSupabaseConfigured ? (
        <div className={styles.formAlert}>
          <FormAlert tone="info" title="Password reset isn't configured">
            This build is missing its Supabase connection settings, so reset emails can&rsquo;t be
            sent.
          </FormAlert>
        </div>
      ) : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <TextField
          inputRef={emailRef}
          id="forgot-email"
          name="email"
          type="email"
          label="Email address"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(null);
          }}
          error={error}
          disabled={disabled}
          required
        />

        <button
          type="submit"
          className={cx('btn btn--primary btn--block')}
          disabled={disabled}
          aria-busy={busy || undefined}
        >
          {busy ? (
            <>
              <span className="btn__spinner" aria-hidden="true" />
              Sending the link…
            </>
          ) : (
            <>
              Send reset link
              <ArrowRightIcon className="btn__icon" />
            </>
          )}
        </button>
      </form>

      <p className={styles.alt}>
        <Link to="/sign-in" className={styles.inlineLink}>
          <ArrowLeftIcon width={15} height={15} style={{ marginRight: '0.35rem' }} />
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

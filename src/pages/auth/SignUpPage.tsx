import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { AuthShell } from '../../components/auth/AuthShell';
import { FormAlert, PasswordField, TextField } from '../../components/ui/Form';
import { ArrowRightIcon, GoogleIcon, MailIcon } from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { rememberAuthNext } from '../../lib/redirect';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validateFullName,
  validateNewPassword,
} from '../../lib/validation';
import type { AuthLocationState } from './SignInPage';
import styles from './auth.module.css';

interface FieldErrors {
  fullName?: string | null;
  email?: string | null;
  password?: string | null;
}

export function SignUpPage() {
  usePageTitle('Create your account');

  const location = useLocation();
  const state = location.state as AuthLocationState | null;
  const from = state?.from ?? null;

  const { signUpWithEmail, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  // Set only when the project asks for email confirmation before a session exists.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const disabled = busy !== null || !isSupabaseConfigured;

  function clearError(field: keyof FieldErrors) {
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;

    const nextErrors: FieldErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validateNewPassword(password),
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.fullName || nextErrors.email || nextErrors.password) return;

    setBusy('email');
    const result = await signUpWithEmail({ fullName, email, password });
    if (result.error) {
      setFormError(result.error);
      setBusy(null);
      return;
    }

    if (result.needsEmailConfirmation) {
      setPendingEmail(email.trim());
      setBusy(null);
      return;
    }

    // A session exists; <GuestOnly> sends the new account to the dashboard.
  }

  async function handleGoogle() {
    if (disabled) return;
    setFormError(null);
    setBusy('google');
    rememberAuthNext(from);
    const result = await signInWithGoogle();
    if (result.error) {
      setFormError(result.error);
      setBusy(null);
    }
  }

  if (pendingEmail) {
    return (
      <AuthShell>
        <div className={styles.statusCard}>
          <span className={styles.statusMark} aria-hidden="true">
            <MailIcon width={22} height={22} />
          </span>
          <div className={styles.head}>
            <p className={styles.eyebrow}>One more step</p>
            <h1 className={styles.title}>
              Confirm your <em className="serif-accent">email.</em>
            </h1>
            <p className={styles.intro}>
              We sent a confirmation link to <strong>{pendingEmail}</strong>. Open it to
              activate your account, then sign in to reach your dashboard.
            </p>
          </div>
          <div className={styles.statusActions}>
            <Link
              to="/sign-in"
              state={from ? ({ from } satisfies AuthLocationState) : undefined}
              className="btn btn--primary btn--block"
            >
              Go to sign in
              <ArrowRightIcon className="btn__icon" />
            </Link>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                setPendingEmail(null);
                setPassword('');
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
        <p className={styles.eyebrow}>Create your account</p>
        <h1 className={styles.title}>
          Your next role starts with a <em className="serif-accent">clear story.</em>
        </h1>
        <p className={styles.intro}>
          Set up your free workspace. Your resumes are saved to your account and visible only to
          you.
        </p>
      </div>

      {!isSupabaseConfigured ? (
        <div className={styles.formAlert}>
          <FormAlert tone="info" title="Sign-up isn't configured">
            This build is missing its Supabase connection settings. Add the project URL and
            publishable key to <code>.env.local</code> to enable accounts.
          </FormAlert>
        </div>
      ) : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <TextField
          id="signup-name"
          name="name"
          type="text"
          label="Full name"
          autoComplete="name"
          placeholder="e.g. Amara Okafor"
          value={fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            clearError('fullName');
          }}
          error={errors.fullName}
          disabled={disabled}
          required
        />

        <TextField
          id="signup-email"
          name="email"
          type="email"
          label="Email address"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearError('email');
          }}
          error={errors.email}
          disabled={disabled}
          required
        />

        <PasswordField
          id="signup-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            clearError('password');
          }}
          error={errors.password}
          hint={`At least ${PASSWORD_MIN_LENGTH} characters, including a letter and a number.`}
          disabled={disabled}
          required
        />

        <button
          type="submit"
          className={cx('btn btn--primary btn--block')}
          disabled={disabled}
          aria-busy={busy === 'email' || undefined}
        >
          {busy === 'email' ? (
            <>
              <span className="btn__spinner" aria-hidden="true" />
              Creating your account…
            </>
          ) : (
            <>
              Create account
              <ArrowRightIcon className="btn__icon" />
            </>
          )}
        </button>
      </form>

      <div className={styles.divider}>
        <span>or</span>
      </div>

      <button
        type="button"
        className={cx('btn btn--secondary btn--block', styles.googleBtn)}
        onClick={handleGoogle}
        disabled={disabled}
        aria-busy={busy === 'google' || undefined}
      >
        {busy === 'google' ? (
          <>
            <span className="btn__spinner" aria-hidden="true" />
            Opening Google…
          </>
        ) : (
          <>
            <GoogleIcon />
            Continue with Google
          </>
        )}
      </button>

      <p className={styles.footnote}>
        By creating an account you agree to our <Link to="/terms" className={styles.inlineLink}>Terms</Link>{' '}
        and <Link to="/privacy" className={styles.inlineLink}>Privacy Policy</Link>. Both documents
        are still in preparation while the product is being built.
      </p>

      <p className={styles.alt}>
        Already have an account?
        <Link
          to="/sign-in"
          state={from ? ({ from } satisfies AuthLocationState) : undefined}
          className={styles.inlineLink}
        >
          Sign in
        </Link>
      </p>

      <p className={styles.footnote}>
        No credit card needed. The conversational resume builder is the next milestone — your
        workspace already saves resume details today.
      </p>
    </AuthShell>
  );
}

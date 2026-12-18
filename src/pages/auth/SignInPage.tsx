import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { AuthShell } from '../../components/auth/AuthShell';
import { FormAlert, PasswordField, TextField } from '../../components/ui/Form';
import { ArrowRightIcon, GoogleIcon } from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { rememberAuthNext } from '../../lib/redirect';
import { isSupabaseConfigured } from '../../lib/supabase';
import { validateEmail, validateRequiredPassword } from '../../lib/validation';
import styles from './auth.module.css';

export interface AuthLocationState {
  from?: string;
}

export function SignInPage() {
  usePageTitle('Sign in');

  const location = useLocation();
  const state = location.state as AuthLocationState | null;
  const from = state?.from ?? null;

  const { signInWithEmail, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);

  const disabled = busy !== null || !isSupabaseConfigured;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;

    const nextErrors = {
      email: validateEmail(email),
      password: validateRequiredPassword(password),
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.email || nextErrors.password) return;

    setBusy('email');
    const result = await signInWithEmail(email, password);
    if (result.error) {
      setFormError(result.error);
      setBusy(null);
    }
    // On success the session updates and <GuestOnly> redirects to `from`
    // (or the dashboard), so the button stays busy until this page unmounts.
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

  return (
    <AuthShell>
      <div className={styles.head}>
        <p className={styles.eyebrow}>Welcome back</p>
        <h1 className={styles.title}>
          Sign in to your <em className="serif-accent">workspace.</em>
        </h1>
        <p className={styles.intro}>
          Pick up where you left off — your resumes are waiting in your dashboard.
        </p>
      </div>

      {!isSupabaseConfigured ? (
        <div className={styles.formAlert}>
          <FormAlert tone="info" title="Sign-in isn't configured">
            This build is missing its Supabase connection settings. Add the project URL and
            publishable key to <code>.env.local</code> to enable accounts.
          </FormAlert>
        </div>
      ) : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <TextField
          id="signin-email"
          name="email"
          type="email"
          label="Email address"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (errors.email) setErrors((previous) => ({ ...previous, email: undefined }));
          }}
          error={errors.email}
          disabled={disabled}
          required
        />

        <div className={styles.passwordRow}>
          <PasswordField
            id="signin-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (errors.password) setErrors((previous) => ({ ...previous, password: undefined }));
            }}
            error={errors.password}
            disabled={disabled}
            required
          />
          <div className={styles.forgotLine}>
            <Link to="/forgot-password" className={styles.inlineLink}>
              Forgot password?
            </Link>
          </div>
        </div>

        <button
          type="submit"
          className={cx('btn btn--primary btn--block')}
          disabled={disabled}
          aria-busy={busy === 'email' || undefined}
        >
          {busy === 'email' ? (
            <>
              <span className="btn__spinner" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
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

      <p className={styles.alt}>
        New to Career Profile?
        <Link
          to="/sign-up"
          state={from ? ({ from } satisfies AuthLocationState) : undefined}
          className={styles.inlineLink}
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

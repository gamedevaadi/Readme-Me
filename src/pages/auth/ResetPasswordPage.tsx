import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { AuthShell } from '../../components/auth/AuthShell';
import { FullPageLoader } from '../../components/ui/FullPageLoader';
import { FormAlert, PasswordField } from '../../components/ui/Form';
import { ArrowRightIcon, LockIcon } from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { PASSWORD_MIN_LENGTH, validateNewPassword } from '../../lib/validation';
import styles from './auth.module.css';

interface FieldErrors {
  password?: string | null;
  confirm?: string | null;
}

/**
 * Landing page for the password-recovery email link. Supabase puts the
 * recovery tokens in the URL hash; the auth client turns them into a session
 * and fires PASSWORD_RECOVERY, which sets `isRecovery` in AuthProvider. Only
 * then is the form available.
 */
export function ResetPasswordPage() {
  usePageTitle('Choose a new password');

  const { user, initializing, isRecovery, updatePassword } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (initializing) {
    return <FullPageLoader label="Verifying your reset link" />;
  }

  if (!user || !isRecovery) {
    return (
      <AuthShell>
        <div className={styles.statusCard}>
          <span className={cx(styles.statusMark, styles.statusMarkError)} aria-hidden="true">
            <LockIcon width={22} height={22} />
          </span>
          <div className={styles.head}>
            <p className={styles.eyebrow}>Reset link inactive</p>
            <h1 className={styles.title}>
              This link has expired or was <em className="serif-accent">already used.</em>
            </h1>
            <p className={styles.intro}>
              Password reset links only work once and expire after a short time. Request a fresh
              one and we&rsquo;ll email it straight away.
            </p>
          </div>
          <div className={styles.statusActions}>
            <Link to="/forgot-password" className="btn btn--primary btn--block">
              Request a new link
              <ArrowRightIcon className="btn__icon" />
            </Link>
            <Link to="/sign-in" className={cx('btn btn--secondary btn--block')}>
              Back to sign in
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const nextErrors: FieldErrors = {
      password: validateNewPassword(password),
      confirm: !confirm ? 'Re-enter your new password.' : confirm !== password ? 'The two passwords don\u2019t match.' : null,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.password || nextErrors.confirm) return;

    setBusy(true);
    const result = await updatePassword(password);
    if (result.error) {
      setFormError(result.error);
      setBusy(false);
      return;
    }

    // The recovery session is a normal session now; the dashboard is unlocked.
    navigate('/dashboard', { replace: true });
  }

  return (
    <AuthShell>
      <div className={styles.head}>
        <p className={styles.eyebrow}>Choose a new password</p>
        <h1 className={styles.title}>
          Almost there — set a <em className="serif-accent">new password.</em>
        </h1>
        <p className={styles.intro}>
          You&rsquo;ve opened a valid reset link for <strong>{user.email}</strong>. Choose a new
          password below and you&rsquo;ll be taken straight to your dashboard.
        </p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <PasswordField
          id="reset-password"
          name="new-password"
          label="New password"
          autoComplete="new-password"
          placeholder="Create a new password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (errors.password) setErrors((previous) => ({ ...previous, password: undefined }));
          }}
          error={errors.password}
          hint={`At least ${PASSWORD_MIN_LENGTH} characters, including a letter and a number.`}
          disabled={busy}
          required
        />

        <PasswordField
          id="reset-password-confirm"
          name="confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          placeholder="Type it once more"
          value={confirm}
          onChange={(event) => {
            setConfirm(event.target.value);
            if (errors.confirm) setErrors((previous) => ({ ...previous, confirm: undefined }));
          }}
          error={errors.confirm}
          disabled={busy}
          required
        />

        <button
          type="submit"
          className={cx('btn btn--primary btn--block')}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? (
            <>
              <span className="btn__spinner" aria-hidden="true" />
              Updating your password…
            </>
          ) : (
            <>
              Update password
              <ArrowRightIcon className="btn__icon" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}

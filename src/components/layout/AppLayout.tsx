import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { cx } from '../../lib/cx';
import { getDisplayName, getInitials } from '../../lib/user';
import { Brand } from '../ui/Brand';
import { FormAlert } from '../ui/Form';
import { LogOutIcon } from '../ui/Icons';
import styles from './AppLayout.module.css';

const YEAR = new Date().getFullYear();

/**
 * Shell for the signed-in workspace: a slim top bar with the account and
 * log-out control, the page content, and a quiet footer. Access is enforced by
 * <RequireAuth> above this layout.
 */
export function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = getDisplayName(user);
  const initials = getInitials(user);
  const email = user?.email ?? '';

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signOut();
    if (result.error) {
      setError(result.error);
      setBusy(false);
      return;
    }
    navigate('/', { replace: true });
  }

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#app-main">
        Skip to content
      </a>

      <header className={styles.header}>
        <div className={cx('container', styles.headerInner)}>
          <div className={styles.identity}>
            <Brand to="/dashboard" />
            <span className={styles.context} aria-hidden="true">
              Workspace
            </span>
          </div>

          <nav className={styles.nav} aria-label="Workspace">
            <NavLink
              to="/dashboard"
              end
              className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
            >
              Resumes
            </NavLink>
            <NavLink
              to="/dashboard/profile"
              className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
            >
              Career profile
            </NavLink>
            <NavLink
              to="/dashboard/portfolio"
              className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
            >
              Portfolio
            </NavLink>
            <NavLink
              to="/dashboard/premium"
              className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
            >
              Premium
            </NavLink>
          </nav>

          <div className={styles.controls}>
            <Link to="/" className={styles.homeLink}>
              Home
            </Link>

            <div className={styles.account}>
              <span className={styles.avatar} aria-hidden="true">
                {initials || '?'}
              </span>
              <span className={styles.accountText}>
                <span className={styles.accountName}>{name || 'Your account'}</span>
                <span className={styles.accountEmail}>{email}</span>
              </span>
            </div>

            <button
              type="button"
              className={styles.logout}
              onClick={handleSignOut}
              disabled={busy}
              aria-busy={busy || undefined}
            >
              {busy ? (
                <span className="btn__spinner" aria-hidden="true" />
              ) : (
                <LogOutIcon width={16} height={16} />
              )}
              <span>{busy ? 'Signing out…' : 'Log out'}</span>
            </button>
          </div>
        </div>

        {error ? (
          <div className={cx('container', styles.errorWrap)}>
            <FormAlert>{error}</FormAlert>
          </div>
        ) : null}
      </header>

      <main id="app-main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <div className={cx('container', styles.footerInner)}>
          <p>© {YEAR} Career Profile. Working name — final brand pending.</p>
          <nav className={styles.footerNav} aria-label="Footer">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

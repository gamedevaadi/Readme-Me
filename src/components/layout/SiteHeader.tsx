import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { NAV_ITEMS, SECTION_IDS } from '../../content/landing';
import { useActiveSection } from '../../hooks/useActiveSection';
import { cx } from '../../lib/cx';
import { ArrowUpRightIcon, CloseIcon, MenuIcon } from '../ui/Icons';
import styles from './SiteHeader.module.css';

const SECTION_ORDER = [
  SECTION_IDS.product,
  SECTION_IDS.process,
  SECTION_IDS.templates,
  SECTION_IDS.pricing,
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const activeSection = useActiveSection(SECTION_ORDER);
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu whenever navigation happens.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    // The sheet covers the viewport, so the page behind it should not scroll.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // If the viewport grows past the mobile breakpoint, drop the menu state so
    // it cannot reappear (with the scroll lock still held) on the way back down.
    const desktop = window.matchMedia('(min-width: 981px)');
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', onBreakpoint);

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onBreakpoint);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  return (
    <header className={cx(styles.header, scrolled && styles.scrolled)}>
      <div className={cx('container', styles.inner)}>
        <Link to="/" className={styles.brand} aria-label="Career Profile — working title, back to home">
          <span className={styles.brandName}>Career Profile</span>
          <span className={styles.brandTag}>working title</span>
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={styles.navLink}
              aria-current={activeSection === item.sectionId ? 'location' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          {user ? (
            <Link to="/dashboard" className={cx('btn btn--primary btn--sm', styles.headerCta)}>
              Open dashboard
              <ArrowUpRightIcon className={cx('btn__icon', styles.ctaIcon)} width={16} height={16} />
            </Link>
          ) : (
            <>
              <Link to="/sign-in" className={styles.signIn}>
                Sign in
              </Link>
              <Link to="/get-started" className={cx('btn btn--primary btn--sm', styles.headerCta)}>
                Get started
                <ArrowUpRightIcon className={cx('btn__icon', styles.ctaIcon)} width={16} height={16} />
              </Link>
            </>
          )}
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <CloseIcon width={20} height={20} /> : <MenuIcon width={20} height={20} />}
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        className={cx(styles.mobilePanel, menuOpen && styles.mobilePanelOpen)}
        inert={!menuOpen}
      >
        <nav className={cx('container', styles.mobileInner)} aria-label="Mobile">
          {NAV_ITEMS.map((item, index) => (
            <Link key={item.href} to={item.href} className={styles.mobileLink}>
              <span className={styles.mobileIndex}>0{index + 1}</span>
              {item.label}
            </Link>
          ))}
          <div className={styles.mobileActions}>
            {user ? (
              <Link to="/dashboard" className="btn btn--primary btn--block">
                Open dashboard
                <ArrowUpRightIcon className="btn__icon" width={16} height={16} />
              </Link>
            ) : (
              <>
                <Link to="/get-started" className="btn btn--primary btn--block">
                  Get started
                  <ArrowUpRightIcon className="btn__icon" width={16} height={16} />
                </Link>
                <Link to="/sign-in" className={cx('btn btn--secondary btn--block', styles.mobileSignIn)}>
                  Sign in
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

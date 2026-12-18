import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { ArrowLeftIcon } from '../ui/Icons';
import styles from './AuthShell.module.css';

const YEAR = new Date().getFullYear();

const ASIDE_POINTS: readonly string[] = [
  'Private by default — every resume you save is visible only to your account.',
  'Five editorial templates, from The Ledger to The Monograph.',
  'Sign in on any device — your work lives with your account, not this browser.',
];

/**
 * Split layout for sign-in, sign-up and password pages: the form on paper,
 * an editorial panel on ink. Reused by every auth route so the flow feels
 * like one place.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#auth-main">
        Skip to content
      </a>
      <div className={styles.frame}>
        <section className={styles.formSide}>
          <header className={styles.top}>
            <Brand to="/" />
            <Link to="/" className={styles.back}>
              <ArrowLeftIcon width={16} height={16} />
              Back to home
            </Link>
          </header>

          <main id="auth-main" tabIndex={-1} className={styles.main}>
            {children}
          </main>

          <p className={styles.legal}>
            © {YEAR} Career Profile. Working name — final brand pending.
          </p>
        </section>

        <aside className={styles.aside} aria-label="About the workspace">
          <div className={styles.asideInner}>
            <p className={styles.asideEyebrow}>The Career Profile workspace</p>
            <p className={styles.asideQuote}>
              A resume is a career story, <em>told well.</em>
            </p>
            <ul className={styles.asideList}>
              {ASIDE_POINTS.map((point, index) => (
                <li key={point}>
                  <span className={styles.asideIndex}>{String(index + 1).padStart(2, '0')}</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <p className={styles.asideNote}>
              The conversational resume builder arrives in the next milestone. Your workspace
              already saves each resume&rsquo;s title, target role, template and status.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

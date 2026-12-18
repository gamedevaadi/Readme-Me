import { Link } from 'react-router-dom';
import { NAV_ITEMS } from '../../content/landing';
import styles from './SiteFooter.module.css';

const YEAR = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.top}>
          <div className={styles.brandCol}>
            <Link
              to="/"
              className={styles.brand}
              aria-label="Career Profile — working title, back to home"
            >
              <span className={styles.brandName}>Career Profile</span>
              <span className={styles.brandTag}>working title</span>
            </Link>
            <p className={styles.statement}>
              A calmer way to turn your experience into a resume — and a story worth sharing.
            </p>
          </div>

          <nav className={styles.col} aria-labelledby="footer-product">
            <h2 id="footer-product" className={styles.colTitle}>
              Product
            </h2>
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link to={item.href}>{item.label}</Link>
                </li>
              ))}
              <li>
                <Link to="/#portfolio">Portfolio website</Link>
              </li>
            </ul>
          </nav>

          <nav className={styles.col} aria-labelledby="footer-legal">
            <h2 id="footer-legal" className={styles.colTitle}>
              Legal
            </h2>
            <ul>
              <li>
                <Link to="/privacy">Privacy policy</Link>
              </li>
              <li>
                <Link to="/terms">Terms of service</Link>
              </li>
              <li>
                <Link to="/contact">Contact</Link>
              </li>
            </ul>
          </nav>

          <div className={styles.col}>
            <h2 className={styles.colTitle}>Contact</h2>
            <ul className={styles.contactList}>
              <li>
                <span className={styles.placeholder}>hello@[your-domain]</span>
                <span className={styles.placeholderTag}>placeholder</span>
              </li>
              <li>
                <span className={styles.placeholder}>LinkedIn — link pending</span>
              </li>
              <li>
                <span className={styles.placeholder}>GitHub — link pending</span>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>© {YEAR} Career Profile. Working name — final brand pending.</p>
          <p>All product previews use sample content.</p>
        </div>
      </div>
    </footer>
  );
}

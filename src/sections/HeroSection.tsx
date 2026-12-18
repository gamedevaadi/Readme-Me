import { Link } from 'react-router-dom';
import { TemplatePreview } from '../components/templates/TemplatePreview';
import { ArrowDownIcon, ArrowRightIcon } from '../components/ui/Icons';
import { cx } from '../lib/cx';
import styles from './HeroSection.module.css';

export function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={cx('container', styles.grid)}>
        <div className={styles.copy}>
          <p className={cx(styles.eyebrow, styles.rise, styles.d1)}>
            AI career profile &amp; resume builder
          </p>

          <h1 id="hero-title" className={cx(styles.title, styles.rise, styles.d2)}>
            Your experience{' '}
            <span className={styles.titleLine}>
              deserves a <em className="serif-accent">better</em>
            </span>{' '}
            <span className={styles.titleLine}>introduction.</span>
          </h1>

          <p className={cx(styles.lede, styles.rise, styles.d3)}>
            Build a professional resume through a simple conversation. Import your profile, answer
            a few questions and let us do the rest.
          </p>

          <div className={cx(styles.actions, styles.rise, styles.d4)}>
            <Link to="/get-started" className="btn btn--primary btn--lg">
              Build my resume
              <ArrowRightIcon className="btn__icon" />
            </Link>
            <Link to="/#templates" className="btn btn--secondary btn--lg">
              Explore templates
              <ArrowDownIcon className="btn__icon" />
            </Link>
          </div>

          <p className={cx(styles.footnote, styles.rise, styles.d5)}>
            For students, developers, designers, engineers, freelancers and working professionals.
          </p>
        </div>

        <div className={cx(styles.stage, styles.rise, styles.d3)}>
          <div className={styles.stageMeta}>
            <span className={styles.stageLabel}>Resume preview</span>
            <span className={styles.sampleTag}>Sample content</span>
          </div>

          <div className={styles.paperWrap}>
            <div className={styles.paper}>
              <TemplatePreview templateId="ledger" />
            </div>
          </div>

          <div className={styles.stageFoot}>
            <div className={styles.stageFact}>
              <span className={styles.stageFactLabel}>Template</span>
              <span className={styles.stageFactValue}>The Ledger</span>
            </div>
            <div className={styles.stageFact}>
              <span className={styles.stageFactLabel}>Format</span>
              <span className={styles.stageFactValue}>A4 · PDF</span>
            </div>
          </div>

          <aside className={styles.noteCard} aria-hidden="true">
            <p className={styles.noteLabel}>AI interview · Sample</p>
            <p className={styles.noteQuestion}>
              “What changed for the team after you shipped it?”
            </p>
            <p className={styles.noteAnswer}>
              “Onboarding dropped from five days to two.”
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { ArrowRightIcon, CheckIcon, InfoIcon } from '../components/ui/Icons';
import { Reveal } from '../components/ui/Reveal';
import { SectionIntro } from '../components/ui/SectionIntro';
import { SECTION_IDS } from '../content/landing';
import { cx } from '../lib/cx';
import styles from './PricingSection.module.css';

const FREE_FEATURES = [
  'AI-guided resume interview',
  'GitHub and LinkedIn imports',
  'Core resume templates',
  'PDF export',
] as const;

const PREMIUM_FEATURES = [
  'Everything in the Free plan',
  'Full template collection',
  'Personal portfolio website',
  'Portfolio generated from your career profile',
] as const;

export function PricingSection() {
  return (
    <section
      id={SECTION_IDS.pricing}
      className={styles.section}
      aria-labelledby="pricing-title"
    >
      <div className="container">
        <Reveal>
          <SectionIntro
            eyebrow="Pricing preview"
            titleId="pricing-title"
            title={
              <>
                Start free. Upgrade when you want{' '}
                <em className="serif-accent">the whole story</em>.
              </>
            }
            lede="A simple two-plan structure. Final prices and billing are not live yet — this preview shows what each plan is planned to include."
          />
        </Reveal>

        <div className={styles.plans}>
          <Reveal className={cx(styles.plan, styles.free)}>
            <header>
              <p className={styles.planKicker}>Free plan</p>
              <h3 className={styles.planTitle}>Everything you need for a strong first resume.</h3>
              <p className={styles.price}>
                <span className={styles.priceMain}>Free</span>
                <span className={styles.priceNote}>to get started</span>
              </p>
            </header>

            <div className={styles.planBody}>
              <p className={styles.includes}>What&rsquo;s included</p>
              <ul className={styles.features}>
                {FREE_FEATURES.map((feature) => (
                  <li key={feature}>
                    <span className={styles.check} aria-hidden="true">
                      <CheckIcon width={13} height={13} />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            <Link to="/get-started" className="btn btn--primary btn--block">
              Start free
              <ArrowRightIcon className="btn__icon" />
            </Link>
          </Reveal>

          <Reveal className={cx(styles.plan, styles.premium)} delay={100}>
            <header>
              <div className={styles.premiumTop}>
                <p className={cx(styles.planKicker, styles.premiumKicker)}>Premium plan</p>
                <span className={styles.premiumBadge}>Includes portfolio website</span>
              </div>
              <h3 className={styles.planTitle}>Your experience, presented for the next step.</h3>
              <p className={cx(styles.price, styles.priceTba)}>
                <span className={styles.priceMain}>Pricing to be announced</span>
              </p>
              <p className={styles.priceNoteBlock}>
                Final pricing has not been set. Nothing is charged today.
              </p>
            </header>

            <div className={styles.planBody}>
              <p className={styles.includes}>What&rsquo;s included</p>
              <ul className={styles.features}>
                {PREMIUM_FEATURES.map((feature) => (
                  <li key={feature}>
                    <span className={styles.check} aria-hidden="true">
                      <CheckIcon width={13} height={13} />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            <Link to="/get-started" className="btn btn--light btn--block">
              Get started with Premium
              <ArrowRightIcon className="btn__icon" />
            </Link>
          </Reveal>
        </div>

        <p className={styles.disclaimer}>
          <InfoIcon width={16} height={16} />
          <span>
            Pricing preview only. No prices have been finalized and no payment is collected on this
            site. Both plan buttons currently lead to an access status page, not a checkout.
          </span>
        </p>
      </div>
    </section>
  );
}

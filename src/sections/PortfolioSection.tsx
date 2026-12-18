import { Link } from 'react-router-dom';
import { ArrowRightIcon, CheckIcon } from '../components/ui/Icons';
import { Reveal } from '../components/ui/Reveal';
import { SECTION_IDS } from '../content/landing';
import { cx } from '../lib/cx';
import styles from './PortfolioSection.module.css';

const PORTFOLIO_POINTS = [
  {
    title: 'One profile, two stages',
    text: 'Your completed resume profile seeds the site, so the story stays consistent from application to follow-up.',
  },
  {
    title: 'Made for the screen',
    text: 'A responsive layout that reads beautifully on a phone, a laptop or a link shared in a message.',
  },
  {
    title: 'A Premium feature',
    text: 'Portfolio websites are included with the Premium plan — not the Free plan.',
  },
] as const;

export function PortfolioSection() {
  return (
    <section
      id={SECTION_IDS.portfolio}
      className={styles.section}
      aria-labelledby="portfolio-title"
    >
      <div className="container">
        <div className={styles.grid}>
          <Reveal className={styles.copy}>
            <div className={styles.top}>
              <p className={styles.eyebrow}>Portfolio website</p>
              <span className={styles.badge}>Premium</span>
            </div>

            <h2 id="portfolio-title" className={styles.title}>
              Your resume, with <em className="serif-accent">room to breathe</em>.
            </h2>

            <p className={styles.lede}>
              Turn your completed career profile into a personal portfolio website. The
              experience, projects and details you have already written become a polished site —
              no second builder, no blank page.
            </p>

            <ul className={styles.points}>
              {PORTFOLIO_POINTS.map((point) => (
                <li className={styles.point} key={point.title}>
                  <span className={styles.pointIcon} aria-hidden="true">
                    <CheckIcon width={14} height={14} />
                  </span>
                  <div>
                    <h3 className={styles.pointTitle}>{point.title}</h3>
                    <p className={styles.pointText}>{point.text}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.actions}>
              <Link to={`/#${SECTION_IDS.pricing}`} className="btn btn--light">
                See what Premium includes
                <ArrowRightIcon className="btn__icon" />
              </Link>
              <p className={styles.actionNote}>
                Portfolio publishing is not live yet — it is being built for Premium.
              </p>
            </div>
          </Reveal>

          <Reveal className={styles.stage} delay={120}>
            <div className={styles.stageMeta}>
              <span>Sample portfolio</span>
              <span>Built from the same profile</span>
            </div>

            <div className={styles.frameWrap}>
              <div className={styles.frameBack} aria-hidden="true" />
              <div className={styles.browser} aria-hidden="true">
                <div className={styles.chrome}>
                  <span />
                  <span />
                  <span />
                  <i>amara-okafor.example</i>
                </div>

                <div className={styles.site}>
                  <header className={styles.siteHead}>
                    <span className={styles.siteLogo}>AO</span>
                    <span className={styles.siteNav}>
                      <i>Work</i>
                      <i>About</i>
                      <i>Contact</i>
                    </span>
                  </header>

                  <div className={styles.siteHero}>
                    <p className={styles.siteKicker}>Product designer · London</p>
                    <p className={styles.siteTitle}>
                      Making complex tools feel <em>obvious.</em>
                    </p>
                    <p className={styles.siteLede}>
                      Eight years shaping workflow software with research, systems and a bias for
                      clarity.
                    </p>
                  </div>

                  <div className={styles.siteWork}>
                    <article>
                      <div className={cx(styles.cover, styles.coverSage)}>
                        <span />
                      </div>
                      <div className={styles.projectMeta}>
                        <p>Northline scheduling</p>
                        <span>Product design · 2024</span>
                      </div>
                    </article>
                    <article>
                      <div className={cx(styles.cover, styles.coverTerra)}>
                        <span />
                      </div>
                      <div className={styles.projectMeta}>
                        <p>Fieldwork offline</p>
                        <span>Research · 2023</span>
                      </div>
                    </article>
                  </div>

                  <footer className={styles.siteFoot}>
                    <span>Selected work · 2019—2026</span>
                    <span>amara@example.com</span>
                  </footer>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

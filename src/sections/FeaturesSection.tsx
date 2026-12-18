import { Link } from 'react-router-dom';
import { CheckIcon, ArrowDownIcon } from '../components/ui/Icons';
import { Reveal } from '../components/ui/Reveal';
import { SectionIntro } from '../components/ui/SectionIntro';
import { FEATURES, SECTION_IDS } from '../content/landing';
import { cx } from '../lib/cx';
import styles from './FeaturesSection.module.css';

/* 26 weeks × 5 days of deterministic, illustrative contribution activity. */
const HEATMAP_LEVELS: readonly number[] = Array.from({ length: 130 }, (_, index) => {
  const week = Math.floor(index / 5);
  const day = index % 5;
  if (week === 11 || week === 12 || week === 23) return 0;
  const seed = (week * 5 + day * 9 + ((week * day) % 7) * 3) % 16;
  if (seed < 3) return 0;
  if (seed < 6) return 1;
  if (seed < 9) return 2;
  if (seed < 12) return 3;
  return 4;
});

const GITHUB_REPOS = [
  { name: 'design-tokens', meta: 'TypeScript' },
  { name: 'field-notes', meta: 'React' },
  { name: 'scheduling-ui', meta: 'CSS' },
] as const;

const LINKEDIN_ITEMS = ['Roles & dates', 'Education', 'Skills'] as const;

function GitHubVisual() {
  return (
    <div className={styles.githubVisual} aria-hidden="true">
      <div className={styles.ghPanel}>
        <div className={styles.ghHead}>
          <span className={styles.ghHandle}>github.com/your-handle</span>
          <span className={styles.ghStatus}>
            <i />
            Profile read
          </span>
        </div>
        <div className={styles.heatmap}>
          {HEATMAP_LEVELS.map((level, index) => (
            <span key={index} data-level={level} />
          ))}
        </div>
        <div className={styles.ghLegend}>
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} data-level={level} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className={styles.ghRepos}>
        <p className={styles.ghReposTitle}>
          Repositories <span>become projects</span>
        </p>
        {GITHUB_REPOS.map((repo) => (
          <div className={styles.ghRepo} key={repo.name}>
            <span className={styles.ghRepoName}>{repo.name}</span>
            <span className={styles.ghRepoMeta}>{repo.meta}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LinkedInVisual() {
  return (
    <div className={styles.liVisual} aria-hidden="true">
      <div className={styles.liDoc}>
        <div className={styles.liDocHead}>
          <span className={styles.liDocBadge}>PDF</span>
          <div>
            <p className={styles.liDocName}>LinkedIn export</p>
            <p className={styles.liDocFile}>profile-export.pdf</p>
          </div>
        </div>
        <span className={styles.liDocRule} />
        <div className={styles.liDocLines}>
          <span style={{ width: '58%' }} data-accent="true" />
          <span style={{ width: '92%' }} />
          <span style={{ width: '84%' }} />
          <span style={{ width: '66%' }} />
          <span style={{ width: '88%' }} />
          <span style={{ width: '46%' }} />
        </div>
      </div>

      <div className={styles.liFields}>
        <p className={styles.liFieldsTitle}>Read into your profile</p>
        {LINKEDIN_ITEMS.map((item) => (
          <div className={styles.liField} key={item}>
            <span className={styles.liCheck}>
              <CheckIcon width={12} height={12} />
            </span>
            {item}
          </div>
        ))}
        <p className={styles.liNote}>You review everything before it is saved.</p>
      </div>
    </div>
  );
}

function InterviewVisual() {
  const progress = [true, true, true, true, false, false, false] as const;
  return (
    <div className={styles.ivVisual} aria-hidden="true">
      <div className={styles.ivPrompt}>
        <p className={styles.ivMeta}>AI interview · 4 of 7</p>
        <p className={styles.ivQuestion}>“What changed for the team after you shipped it?”</p>
      </div>
      <div className={styles.ivAnswer}>
        <p className={styles.ivMeta}>Your answer</p>
        <p className={styles.ivReply}>
          “Onboarding went from five days to two. Support tickets dropped by a third.”
        </p>
      </div>
      <div className={styles.ivDots}>
        {progress.map((done, index) => (
          <span key={index} data-on={done || undefined} />
        ))}
      </div>
    </div>
  );
}

function ResumeVisual() {
  return (
    <div className={styles.rsVisual} aria-hidden="true">
      <div className={styles.rsSheet}>
        <p className={styles.rsName}>Amara Okafor</p>
        <p className={styles.rsRole}>Senior Product Designer</p>
        <span className={styles.rsRule} />
        <span className={styles.rsLine} style={{ width: '94%' }} />
        <span className={styles.rsLine} style={{ width: '86%' }} />
        <span className={styles.rsLine} style={{ width: '70%' }} />
        <span className={styles.rsLabel}>Experience</span>
        <span className={styles.rsLine} style={{ width: '90%' }} />
        <span className={styles.rsLine} style={{ width: '82%' }} />
        <span className={styles.rsLine} style={{ width: '64%' }} />
      </div>
      <ul className={styles.rsNotes}>
        <li>
          <CheckIcon width={14} height={14} />
          Outcome-led wording
        </li>
        <li>
          <CheckIcon width={14} height={14} />
          Consistent structure
        </li>
        <li>
          <CheckIcon width={14} height={14} />
          You edit every line
        </li>
      </ul>
    </div>
  );
}

function PdfVisual() {
  return (
    <div className={styles.pdfVisual} aria-hidden="true">
      <div className={styles.pdfFile}>
        <span className={styles.pdfBadge}>PDF</span>
        <span className={styles.pdfInfo}>
          <span className={styles.pdfName}>Amara-Okafor-Resume.pdf</span>
          <span className={styles.pdfMeta}>Ready for applications and interviews</span>
        </span>
      </div>
      <div className={styles.pdfSpecs}>
        <div>
          <span>Paper</span>
          <strong>A4</strong>
        </div>
        <div>
          <span>Format</span>
          <strong>PDF</strong>
        </div>
        <div>
          <span>Layout</span>
          <strong>Typeset</strong>
        </div>
      </div>
    </div>
  );
}

function PortfolioMini() {
  return (
    <div className={styles.ptMini} aria-hidden="true">
      <div className={styles.ptChrome}>
        <span />
        <span />
        <span />
        <i className={styles.ptUrl}>amara-okafor.example</i>
      </div>
      <div className={styles.ptSite}>
        <div className={styles.ptSiteHead}>
          <span className={styles.ptLogo}>AO</span>
          <span className={styles.ptNav}>
            <i>Work</i>
            <i>About</i>
            <i>Contact</i>
          </span>
        </div>
        <p className={styles.ptHeadline}>
          Making complex tools feel <em>obvious.</em>
        </p>
        <div className={styles.ptTiles}>
          <div>
            <span className={cx(styles.ptCover, styles.ptCoverOne)} />
            <p>Northline scheduling</p>
            <small>Product design · 2024</small>
          </div>
          <div>
            <span className={cx(styles.ptCover, styles.ptCoverTwo)} />
            <p>Fieldwork offline</p>
            <small>Research · 2023</small>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeaturesSection() {
  const github = FEATURES.github;
  const linkedin = FEATURES.linkedin;
  const interview = FEATURES.interview;
  const resume = FEATURES.resume;
  const pdf = FEATURES.pdf;
  const portfolio = FEATURES.portfolio;

  return (
    <section id={SECTION_IDS.product} className={styles.section} aria-labelledby="features-title">
      <div className="container">
        <Reveal>
          <SectionIntro
            eyebrow="Product"
            titleId="features-title"
            title={
              <>
                Everything your career story needs, in one{' '}
                <em className="serif-accent">considered</em> place.
              </>
            }
            lede="Import what already exists, add what only you know, and leave with a resume — and, on Premium, a portfolio — that feel like one coherent story."
          />
        </Reveal>

        <div className={styles.grid}>
          <Reveal className={cx(styles.card, styles.github)}>
            <p className={styles.eyebrow}>{github.eyebrow}</p>
            <h3 className={styles.title}>{github.title}</h3>
            <p className={styles.desc}>{github.description}</p>
            <div className={styles.visual}>
              <GitHubVisual />
            </div>
          </Reveal>

          <Reveal className={cx(styles.card, styles.linkedin)} delay={90}>
            <p className={styles.eyebrow}>{linkedin.eyebrow}</p>
            <h3 className={styles.title}>{linkedin.title}</h3>
            <p className={styles.desc}>{linkedin.description}</p>
            <div className={styles.visual}>
              <LinkedInVisual />
            </div>
          </Reveal>

          <Reveal className={cx(styles.card, styles.interview)}>
            <p className={styles.eyebrow}>{interview.eyebrow}</p>
            <h3 className={styles.title}>{interview.title}</h3>
            <p className={styles.desc}>{interview.description}</p>
            <div className={styles.visual}>
              <InterviewVisual />
            </div>
          </Reveal>

          <Reveal className={cx(styles.card, styles.resume)} delay={90}>
            <p className={styles.eyebrow}>{resume.eyebrow}</p>
            <h3 className={styles.title}>{resume.title}</h3>
            <p className={styles.desc}>{resume.description}</p>
            <div className={styles.visual}>
              <ResumeVisual />
            </div>
          </Reveal>

          <Reveal className={cx(styles.card, styles.pdf)} delay={180}>
            <p className={styles.eyebrow}>{pdf.eyebrow}</p>
            <h3 className={styles.title}>{pdf.title}</h3>
            <p className={styles.desc}>{pdf.description}</p>
            <div className={styles.visual}>
              <PdfVisual />
            </div>
          </Reveal>

          <Reveal className={cx(styles.card, styles.portfolio)}>
            <div className={styles.portfolioCopy}>
              <div className={styles.portfolioTop}>
                <p className={styles.eyebrow}>{portfolio.eyebrow}</p>
                <span className={styles.premiumTag}>Premium feature</span>
              </div>
              <h3 className={cx(styles.title, styles.portfolioTitle)}>{portfolio.title}</h3>
              <p className={cx(styles.desc, styles.portfolioDesc)}>{portfolio.description}</p>
              <Link to={`/#${SECTION_IDS.portfolio}`} className={cx('text-link', styles.portfolioLink)}>
                Explore the portfolio feature
                <ArrowDownIcon width={16} height={16} />
              </Link>
            </div>
            <PortfolioMini />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

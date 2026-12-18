import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { ProvenanceBadge } from '../../components/profile/ProvenanceBadge';
import {
  AlertIcon,
  ArrowRightIcon,
  AwardIcon,
  BriefcaseIcon,
  CheckIcon,
  CloseIcon,
  FolderIcon,
  GithubIcon,
  GlobeIcon,
  GraduationIcon,
  LinkedinIcon,
  MapPinIcon,
  PencilIcon,
  StoryIcon,
  UserIcon,
} from '../../components/ui/Icons';
import { IMPORT_OPTIONS, SECTION_COPY, type ImportOption } from '../../content/profile';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import { getCareerProfile } from '../../lib/profile';
import {
  BASIC_FIELD_KEYS,
  BASIC_FIELD_LABELS,
  deriveGithubUrl,
  emptyProfile,
  hasProfileContent,
  summarizeProfile,
  type BasicFieldKey,
  type CareerProfile,
  type ListSectionKey,
} from '../../lib/profileTypes';
import { formatDateRange, formatPartialDate } from '../../lib/profileValidation';
import styles from './ProfilePage.module.css';

const TIMESTAMP_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : TIMESTAMP_FORMAT.format(date);
}

function displayUrl(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function metaFor(profile: CareerProfile, key: BasicFieldKey) {
  return profile.fieldSources[key] ?? { source: 'manual' as const, confirmed: true };
}

const OPTION_ICONS: Record<ImportOption['id'], typeof UserIcon> = {
  github: GithubIcon,
  linkedin: LinkedinIcon,
  manual: PencilIcon,
};

function ImportOptionCard({ option }: { option: ImportOption }) {
  const Icon = OPTION_ICONS[option.id];
  return (
    <article className={cx(styles.optionCard, styles[`option_${option.id}`])}>
      <span className={styles.optionIcon} aria-hidden="true">
        <Icon width={20} height={20} />
      </span>
      <p className={styles.optionShort}>{option.short}</p>
      <h3 className={styles.optionTitle}>{option.title}</h3>
      <p className={styles.optionText}>{option.description}</p>
      <ul className={styles.optionPoints}>
        {option.points.map((point) => (
          <li key={point}>
            <CheckIcon width={14} height={14} />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <Link to={option.to} className={cx('btn btn--secondary', styles.optionCta)}>
        {option.cta}
        <ArrowRightIcon className="btn__icon" width={16} height={16} />
      </Link>
    </article>
  );
}

/** One labelled basic field with its provenance badge. */
function BasicValue({
  profile,
  field,
  children,
}: {
  profile: CareerProfile;
  field: BasicFieldKey;
  children: ReactNode;
}) {
  const meta = metaFor(profile, field);
  return (
    <div className={styles.basicValue}>
      {children}
      <ProvenanceBadge source={meta.source} confirmed={meta.confirmed} />
    </div>
  );
}

function EmptySections({ section }: { section: ListSectionKey }) {
  const copy = SECTION_COPY[section];
  return (
    <p className={styles.sectionEmpty}>
      {copy.empty}{' '}
      <Link to="/dashboard/profile/import/manual" className={styles.inlineLink}>
        {copy.addLabel}
      </Link>
    </p>
  );
}

function ExperienceSection({ profile }: { profile: CareerProfile }) {
  return (
    <section className={styles.section} aria-labelledby="experience-heading">
      <div className={styles.sectionHead}>
        <h2 id="experience-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <BriefcaseIcon width={17} height={17} />
          </span>
          Experience
        </h2>
        <span className={styles.count}>{profile.experience.length}</span>
      </div>
      {profile.experience.length === 0 ? (
        <EmptySections section="experience" />
      ) : (
        <ul className={styles.entries}>
          {profile.experience.map((item) => {
            const dates = formatDateRange(item.startDate, item.endDate, item.current);
            const sub = [item.company, item.location].filter(Boolean).join(' · ');
            return (
              <li key={item.id} className={styles.entry}>
                <div className={styles.entryHead}>
                  <div className={styles.entryHeadText}>
                    <h3 className={styles.entryTitle}>{item.title || 'Untitled role'}</h3>
                    {sub ? <p className={styles.entrySub}>{sub}</p> : null}
                  </div>
                  <ProvenanceBadge source={item.source} confirmed={item.confirmed} />
                </div>
                {dates ? <p className={styles.entryDates}>{dates}</p> : null}
                {item.description ? <p className={styles.entryText}>{item.description}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function EducationSection({ profile }: { profile: CareerProfile }) {
  return (
    <section className={styles.section} aria-labelledby="education-heading">
      <div className={styles.sectionHead}>
        <h2 id="education-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <GraduationIcon width={17} height={17} />
          </span>
          Education
        </h2>
        <span className={styles.count}>{profile.education.length}</span>
      </div>
      {profile.education.length === 0 ? (
        <EmptySections section="education" />
      ) : (
        <ul className={styles.entries}>
          {profile.education.map((item) => {
            const dates = formatDateRange(item.startDate, item.endDate, false);
            return (
              <li key={item.id} className={styles.entry}>
                <div className={styles.entryHead}>
                  <div className={styles.entryHeadText}>
                    <h3 className={styles.entryTitle}>{item.school || 'Untitled qualification'}</h3>
                    {item.degree ? <p className={styles.entrySub}>{item.degree}</p> : null}
                  </div>
                  <ProvenanceBadge source={item.source} confirmed={item.confirmed} />
                </div>
                {dates ? <p className={styles.entryDates}>{dates}</p> : null}
                {item.description ? <p className={styles.entryText}>{item.description}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SkillsSection({ profile }: { profile: CareerProfile }) {
  return (
    <section className={styles.section} aria-labelledby="skills-heading">
      <div className={styles.sectionHead}>
        <h2 id="skills-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <UserIcon width={17} height={17} />
          </span>
          Skills
        </h2>
        <span className={styles.count}>{profile.skills.length}</span>
      </div>
      {profile.skills.length === 0 ? (
        <EmptySections section="skills" />
      ) : (
        <ul className={styles.skillList}>
          {profile.skills.map((item) => (
            <li key={item.id} className={styles.skillRow}>
              <span className={styles.skillName}>{item.name}</span>
              <ProvenanceBadge source={item.source} confirmed={item.confirmed} />
            </li>
          ))}
        </ul>
      )}
      <p className={styles.sectionFoot}>
        Skills here are ones you or an import listed as skills. Programming languages on a repository
        are shown with the project only — they are not treated as your skill level.
      </p>
    </section>
  );
}

function CertificationsSection({ profile }: { profile: CareerProfile }) {
  return (
    <section className={styles.section} aria-labelledby="certifications-heading">
      <div className={styles.sectionHead}>
        <h2 id="certifications-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <AwardIcon width={17} height={17} />
          </span>
          Certifications
        </h2>
        <span className={styles.count}>{profile.certifications.length}</span>
      </div>
      {profile.certifications.length === 0 ? (
        <EmptySections section="certifications" />
      ) : (
        <ul className={styles.entries}>
          {profile.certifications.map((item) => (
            <li key={item.id} className={styles.entry}>
              <div className={styles.entryHead}>
                <div className={styles.entryHeadText}>
                  <h3 className={styles.entryTitle}>{item.name || 'Untitled certification'}</h3>
                  {item.authority ? <p className={styles.entrySub}>{item.authority}</p> : null}
                </div>
                <ProvenanceBadge source={item.source} confirmed={item.confirmed} />
              </div>
              {item.issueDate ? (
                <p className={styles.entryDates}>Issued {formatPartialDate(item.issueDate)}</p>
              ) : null}
              {item.url ? (
                <a
                  className={styles.entryLink}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View credential
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProjectsSection({ profile }: { profile: CareerProfile }) {
  return (
    <section className={styles.section} aria-labelledby="projects-heading">
      <div className={styles.sectionHead}>
        <h2 id="projects-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <FolderIcon width={17} height={17} />
          </span>
          Projects
        </h2>
        <span className={styles.count}>{profile.projects.length}</span>
      </div>
      {profile.projects.length === 0 ? (
        <EmptySections section="projects" />
      ) : (
        <ul className={styles.entries}>
          {profile.projects.map((item) => (
            <li key={item.id} className={styles.entry}>
              <div className={styles.entryHead}>
                <div className={styles.entryHeadText}>
                  <h3 className={styles.entryTitle}>
                    {item.url ? (
                      <a
                        className={styles.entryTitleLink}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.name || 'Untitled project'}
                      </a>
                    ) : (
                      item.name || 'Untitled project'
                    )}
                  </h3>
                  {item.url ? <p className={styles.entrySub}>{displayUrl(item.url)}</p> : null}
                </div>
                <ProvenanceBadge source={item.source} confirmed={item.confirmed} />
              </div>
              {item.description ? <p className={styles.entryText}>{item.description}</p> : null}
              {item.languages.length > 0 ? (
                <p className={styles.entryMeta}>
                  <span>Repository languages</span> {item.languages.join(', ')} — repository
                  metadata, not a skill rating
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Achievements, leadership and volunteering kept by the career interview. */
function InterviewExtrasSection({ profile }: { profile: CareerProfile }) {
  const extras = profile.interviewData?.extras;
  if (!extras) return null;

  const groups = [
    { key: 'achievements', title: 'Achievements', entries: extras.achievements },
    { key: 'leadership', title: 'Leadership', entries: extras.leadership },
    { key: 'volunteering', title: 'Volunteering', entries: extras.volunteering },
  ].filter((group) => group.entries.length > 0);

  const additional = extras.additionalInformation.trim();
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0) + (additional ? 1 : 0);
  if (total === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="interview-extras-heading">
      <div className={styles.sectionHead}>
        <h2 id="interview-extras-heading" className={styles.sectionTitle}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <StoryIcon width={17} height={17} />
          </span>
          From your career interview
        </h2>
        <span className={styles.count}>{total}</span>
      </div>
      <div className={styles.extraGroups}>
        {groups.map((group) => (
          <div key={group.key} className={styles.extraGroup}>
            <h3 className={styles.extraTitle}>{group.title}</h3>
            <ul className={styles.entries}>
              {group.entries.map((entry) => (
                <li key={entry.id} className={styles.entry}>
                  <div className={styles.entryHead}>
                    <div className={styles.entryHeadText}>
                      <h4 className={styles.entryTitle}>{entry.title || 'Untitled entry'}</h4>
                      {entry.organization ? (
                        <p className={styles.entrySub}>{entry.organization}</p>
                      ) : null}
                    </div>
                  </div>
                  {entry.detail && entry.detail !== entry.title ? (
                    <p className={styles.entryText}>{entry.detail}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {additional ? (
          <div className={styles.extraGroup}>
            <h3 className={styles.extraTitle}>Additional information</h3>
            <p className={styles.entryText}>{additional}</p>
          </div>
        ) : null}
      </div>
      <p className={styles.sectionFoot}>
        These entries were kept as you described them in the interview and are stored with your
        career profile.
      </p>
    </section>
  );
}

export function ProfilePage() {
  usePageTitle('Career profile');

  const { user } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? '';

  const [profile, setProfile] = useState<CareerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(() => {
    const imported = (location.state as { imported?: string } | null)?.imported;
    return imported
      ? `${imported} details were saved to your career profile after you confirmed them.`
      : null;
  });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getCareerProfile(userId)
      .then((loaded) => {
        if (cancelled) return;
        setProfile(loaded ?? emptyProfile());
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : "We couldn't load your career profile. Please try again.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  function retryLoad() {
    setLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  const header = (
    <header className={styles.head}>
      <div className={styles.headCopy}>
        <p className={styles.eyebrow}>Career profile</p>
        <h1 className={styles.title}>
          Your career, <em className="serif-accent">in one place.</em>
        </h1>
        <p className={styles.headText}>
          Import what is already written down on GitHub or LinkedIn, or type it in yourself. Nothing
          is added to your profile until you have reviewed and confirmed it — and every detail keeps
          a label showing where it came from.
        </p>
      </div>
      {profile && hasProfileContent(profile) ? (
        <div className={styles.headActions}>
          <Link to="/dashboard/profile/interview" className="btn btn--primary">
            <StoryIcon width={16} height={16} />
            Career interview
          </Link>
          <Link to="/dashboard/profile/import/manual" className="btn btn--secondary">
            <PencilIcon width={16} height={16} />
            Edit manually
          </Link>
          <a href="#more-ways" className="btn btn--secondary">
            Import or refresh
          </a>
        </div>
      ) : null}
    </header>
  );

  if (loading) {
    return (
      <div className={styles.page}>
        <div className="container">
          {header}
          <div className={styles.loadingCard} role="status" aria-live="polite">
            <span className="btn__spinner" aria-hidden="true" />
            <span>Loading your career profile…</span>
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className={styles.page}>
        <div className="container">
          {header}
          <div className={styles.stateCard} role="alert">
            <span className={cx(styles.stateMark, styles.stateMarkError)} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h2 className={styles.stateTitle}>We couldn&rsquo;t load your career profile</h2>
            <p className={styles.stateText}>
              {loadError ?? "We couldn't load your career profile. Please try again."}
            </p>
            <button type="button" className="btn btn--secondary" onClick={retryLoad}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filled = hasProfileContent(profile);
  const missingBasics = BASIC_FIELD_KEYS.filter(
    (key) => key !== 'avatarUrl' && profile.basics[key].trim().length === 0,
  );

  return (
    <div className={styles.page}>
      <div className="container">
        {header}

        {notice ? (
          <div className={styles.notice} role="status">
            <span>{notice}</span>
            <button
              type="button"
              className={styles.noticeClose}
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
            >
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        ) : null}

        {!filled ? (
          <section className={styles.start} aria-labelledby="start-heading">
            <div className={styles.startHead}>
              <h2 id="start-heading" className={styles.startTitle}>
                Choose how to <em className="serif-accent">start.</em>
              </h2>
              <p className={styles.startText}>
                Your career profile is empty. Pick whichever source already has your details — you
                can combine them, and fill in anything missing by hand afterwards.
              </p>
            </div>
            <div className={styles.interviewBanner}>
              <span className={styles.interviewMark} aria-hidden="true">
                <StoryIcon width={20} height={20} />
              </span>
              <div className={styles.interviewCopy}>
                <p className={styles.interviewEyebrow}>Prefer a conversation?</p>
                <h3 className={styles.interviewTitle}>Let the career interview ask the questions.</h3>
                <p className={styles.interviewText}>
                  One question at a time, with follow-ups only where they help. It turns your
                  answers into structured profile details and flags what is still missing.
                </p>
              </div>
              <Link to="/dashboard/profile/interview" className="btn btn--primary">
                Start the interview
                <ArrowRightIcon className="btn__icon" width={16} height={16} />
              </Link>
            </div>
            <ul className={styles.optionGrid}>
              {IMPORT_OPTIONS.map((option) => (
                <li key={option.id}>
                  <ImportOptionCard option={option} />
                </li>
              ))}
            </ul>
            <p className={styles.startNote}>
              Files you upload are read in your browser and never sent to a server. Nothing is saved
              until you confirm the review step. You can also{' '}
              <Link to="/dashboard/profile/import/manual" className={styles.inlineLink}>
                enter everything manually
              </Link>
              .
            </p>
          </section>
        ) : (
          <>
            <section className={styles.overview} aria-labelledby="overview-heading">
              <div className={styles.overviewHead}>
                <div className={styles.identity}>
                  {profile.basics.avatarUrl ? (
                    <img
                      className={styles.avatar}
                      src={profile.basics.avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        event.currentTarget.style.visibility = 'hidden';
                      }}
                    />
                  ) : (
                    <span className={cx(styles.avatar, styles.avatarFallback)} aria-hidden="true">
                      {initialsOf(profile.basics.fullName) || <UserIcon width={24} height={24} />}
                    </span>
                  )}

                  <div className={styles.identityText}>
                    <div className={styles.basicValue}>
                      <h2 id="overview-heading" className={styles.name}>
                        {profile.basics.fullName.trim() || 'Name not added yet'}
                      </h2>
                      {profile.basics.fullName.trim() ? (
                        <ProvenanceBadge {...metaFor(profile, 'fullName')} />
                      ) : null}
                    </div>

                    {profile.basics.headline.trim() ? (
                      <BasicValue profile={profile} field="headline">
                        <p className={styles.headline}>{profile.basics.headline}</p>
                      </BasicValue>
                    ) : null}

                    {profile.basics.location.trim() ? (
                      <BasicValue profile={profile} field="location">
                        <p className={styles.location}>
                          <MapPinIcon width={15} height={15} />
                          <span>{profile.basics.location}</span>
                        </p>
                      </BasicValue>
                    ) : null}
                  </div>
                </div>

                <div className={styles.overviewActions}>
                  <p className={styles.countLabel}>
                    {summarizeProfile(profile) || 'Profile basics saved'}
                  </p>
                  {profile.updatedAt ? (
                    <p className={styles.updated}>
                      Last saved <time dateTime={profile.updatedAt}>{formatTimestamp(profile.updatedAt)}</time>
                    </p>
                  ) : null}
                </div>
              </div>

              {profile.basics.bio.trim() ? (
                <BasicValue profile={profile} field="bio">
                  <p className={styles.bio}>{profile.basics.bio}</p>
                </BasicValue>
              ) : null}

              <div className={styles.links}>
                {profile.basics.website.trim() ? (
                  <BasicValue profile={profile} field="website">
                    <a
                      className={styles.contactLink}
                      href={profile.basics.website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <GlobeIcon width={16} height={16} />
                      <span>{displayUrl(profile.basics.website)}</span>
                    </a>
                  </BasicValue>
                ) : null}
                {profile.basics.linkedinUrl.trim() ? (
                  <BasicValue profile={profile} field="linkedinUrl">
                    <a
                      className={styles.contactLink}
                      href={profile.basics.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <LinkedinIcon width={16} height={16} />
                      <span>{displayUrl(profile.basics.linkedinUrl)}</span>
                    </a>
                  </BasicValue>
                ) : null}
                {profile.basics.githubUsername.trim() ? (
                  <BasicValue profile={profile} field="githubUsername">
                    <a
                      className={styles.contactLink}
                      href={deriveGithubUrl(profile.basics.githubUsername)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <GithubIcon width={16} height={16} />
                      <span>github.com/{profile.basics.githubUsername}</span>
                    </a>
                  </BasicValue>
                ) : null}
              </div>

              {missingBasics.length > 0 ? (
                <p className={styles.missing}>
                  <StoryIcon width={16} height={16} />
                  <span>
                    Still blank: {missingBasics.map((key) => BASIC_FIELD_LABELS[key]).join(', ')}.{' '}
                    <Link to="/dashboard/profile/import/manual" className={styles.inlineLink}>
                      Fill in missing details
                    </Link>
                  </span>
                </p>
              ) : null}
            </section>

            <div className={styles.sectionsGrid}>
              <div className={styles.sectionsMain}>
                <ExperienceSection profile={profile} />
                <EducationSection profile={profile} />
                <CertificationsSection profile={profile} />
                <ProjectsSection profile={profile} />
              </div>
              <div className={styles.sectionsAside}>
                <SkillsSection profile={profile} />
              </div>
            </div>

            <InterviewExtrasSection profile={profile} />

            {profile.sources.length > 0 ? (
              <section className={styles.history} aria-labelledby="history-heading">
                <div className={styles.sectionHead}>
                  <h2 id="history-heading" className={styles.sectionTitle}>
                    <span className={styles.sectionIcon} aria-hidden="true">
                      <StoryIcon width={17} height={17} />
                    </span>
                    Import history
                  </h2>
                </div>
                <ul className={styles.historyList}>
                  {profile.sources.map((record) => (
                    <li key={record.id} className={styles.historyRow}>
                      <div className={styles.historyText}>
                        <p className={styles.historyLabel}>{record.label}</p>
                        {record.detail ? <p className={styles.historyDetail}>{record.detail}</p> : null}
                      </div>
                      <div className={styles.historyMeta}>
                        <ProvenanceBadge source={record.source} confirmed />
                        <time dateTime={record.at}>{formatTimestamp(record.at)}</time>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}

        {filled ? (
          <section id="more-ways" className={styles.more} aria-labelledby="more-heading">
            <div className={styles.sectionHead}>
              <h2 id="more-heading" className={styles.sectionTitle}>
                <span className={styles.sectionIcon} aria-hidden="true">
                  <StoryIcon width={17} height={17} />
                </span>
                Add more, or refresh from a source
              </h2>
            </div>
            <p className={styles.moreText}>
              Imports add to what you already have — existing details are kept unless you tick to
              replace them, and anything already in your profile starts unticked.
            </p>
            <ul className={styles.optionGrid}>
              {IMPORT_OPTIONS.map((option) => (
                <li key={option.id}>
                  <ImportOptionCard option={option} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className={styles.privacyNote}>
          Your career profile is stored in your account and visible only to you.
        </p>
      </div>
    </div>
  );
}

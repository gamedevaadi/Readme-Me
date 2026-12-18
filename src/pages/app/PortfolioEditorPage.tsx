import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { PortfolioSite } from '../../components/portfolio/PortfolioSite';
import { FormAlert } from '../../components/ui/Form';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  GlobeIcon,
  InfoIcon,
} from '../../components/ui/Icons';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cx } from '../../lib/cx';
import type { PortfolioEntitlementRow, PortfolioRow } from '../../lib/database.types';
import {
  contrastRatio,
  isAccentAccessible,
  isValidPortfolioSlug,
  normalizeHexColor,
  normalizePortfolioConfig,
  PORTFOLIO_THEMES,
  PORTFOLIO_TYPOGRAPHY,
  portfolioPublicUrl,
  portfolioSeo,
  portfolioThemeMeta,
  refreshPortfolioFromProfile,
  sectionHasContent,
} from '../../lib/portfolioDocument';
import {
  entitlementIsActive,
  getPortfolio,
  getPortfolioEntitlement,
  updatePortfolio,
} from '../../lib/portfolios';
import type {
  PortfolioConfig,
  PortfolioTheme,
  PortfolioTypography,
} from '../../lib/portfolioTypes';
import { getCareerProfile } from '../../lib/profile';
import { emptyProfile, type CareerProfile } from '../../lib/profileTypes';
import styles from './PortfolioEditorPage.module.css';

type Status = 'loading' | 'ready' | 'missing' | 'error';

const ACCENT_PRESETS = [
  '#9a5437',
  '#b66b4b',
  '#56634d',
  '#3f5d4b',
  '#2f5d7c',
  '#7a3e5d',
  '#171916',
  '#b8c3ac',
  '#e0a486',
  '#7fa38a',
];

function configKey(config: PortfolioConfig | null): string {
  return config ? JSON.stringify(config) : '';
}

export function PortfolioEditorPage() {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';
  const email = user?.email ?? '';

  const [portfolio, setPortfolio] = useState<PortfolioRow | null>(null);
  const [profile, setProfile] = useState<CareerProfile>(emptyProfile);
  const [entitlement, setEntitlement] = useState<PortfolioEntitlementRow | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [title, setTitle] = useState('');
  const [savedTitle, setSavedTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [savedSlug, setSavedSlug] = useState('');
  const [config, setConfig] = useState<PortfolioConfig | null>(null);
  const [savedConfig, setSavedConfig] = useState<PortfolioConfig | null>(null);
  const [published, setPublished] = useState(false);
  const [savedPublished, setSavedPublished] = useState(false);

  const [accentDraft, setAccentDraft] = useState('#9a5437');
  const [accentError, setAccentError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  usePageTitle(portfolio ? `Edit ${portfolio.title}` : 'Edit portfolio');

  useEffect(() => {
    if (!userId || !portfolioId) return;
    let cancelled = false;

    Promise.all([
      getPortfolio(userId, portfolioId),
      getCareerProfile(userId).catch(() => null),
      getPortfolioEntitlement(userId).catch(() => null),
    ])
      .then(([row, profileRow, entitlementRow]) => {
        if (cancelled) return;
        if (!row) {
          setStatus('missing');
          return;
        }
        const nextProfile = profileRow ?? emptyProfile();
        const nextConfig = normalizePortfolioConfig(row.config, nextProfile, email);
        setPortfolio(row);
        setProfile(nextProfile);
        setEntitlement(entitlementRow);
        setTitle(row.title);
        setSavedTitle(row.title);
        setSlug(row.slug);
        setSavedSlug(row.slug);
        setConfig(nextConfig);
        setSavedConfig(nextConfig);
        setPublished(row.published);
        setSavedPublished(row.published);
        setAccentDraft(nextConfig.accentColor);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : "We couldn't load that portfolio.");
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, portfolioId, email, reloadKey]);

  const dirty =
    Boolean(config) &&
    (title !== savedTitle ||
      slug !== savedSlug ||
      configKey(config) !== configKey(savedConfig) ||
      published !== savedPublished);

  const seo = useMemo(() => (config ? portfolioSeo(config, title) : null), [config, title]);
  const canPublish = entitlementIsActive(entitlement);

  function setTheme(theme: PortfolioTheme) {
    if (!config) return;
    const meta = portfolioThemeMeta(theme);
    const accent = isAccentAccessible(config.accentColor, theme)
      ? config.accentColor
      : meta.defaultAccent;
    setConfig({ ...config, theme, accentColor: accent });
    setAccentDraft(accent);
    setAccentError(null);
  }

  function applyAccent(value: string) {
    if (!config) return;
    const normalized = normalizeHexColor(value);
    if (!normalized) {
      setAccentError('Use a hex colour like #56634d.');
      return;
    }
    if (!isAccentAccessible(normalized, config.theme)) {
      setAccentError(
        `That colour is too low-contrast on this theme (${contrastRatio(
          normalized,
          portfolioThemeMeta(config.theme).background,
        ).toFixed(1)}:1). Choose one with at least 4.5:1.`,
      );
      return;
    }
    setConfig({ ...config, accentColor: normalized });
    setAccentDraft(normalized);
    setAccentError(null);
  }

  function moveSection(index: number, direction: -1 | 1) {
    if (!config) return;
    const next = index + direction;
    if (next < 0 || next >= config.sections.length) return;
    const sections = [...config.sections];
    [sections[index], sections[next]] = [sections[next], sections[index]];
    setConfig({ ...config, sections });
  }

  function toggleSection(index: number, enabled: boolean) {
    if (!config) return;
    setConfig({
      ...config,
      sections: config.sections.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, enabled } : section,
      ),
    });
  }

  function toggleProject(projectId: string) {
    if (!config) return;
    const has = config.highlightedProjectIds.includes(projectId);
    setConfig({
      ...config,
      highlightedProjectIds: has
        ? config.highlightedProjectIds.filter((id) => id !== projectId)
        : [...config.highlightedProjectIds, projectId],
    });
  }

  async function handleSave() {
    if (!portfolio || !config || !userId || saving) return;
    if (!title.trim()) {
      setSaveError('Give the portfolio a title.');
      return;
    }
    if (!isValidPortfolioSlug(slug)) {
      setSaveError('Use a public address with 3–60 lowercase letters, numbers or hyphens.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    setNotice(null);
    try {
      const updated = await updatePortfolio(userId, portfolio.id, {
        title,
        slug,
        config,
      });
      setPortfolio(updated);
      setSavedTitle(title);
      setSavedSlug(slug);
      setSavedConfig(config);
      setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "We couldn't save that portfolio.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishToggle() {
    if (!portfolio || !config || !userId || publishing) return;
    setPublishing(true);
    setSaveError(null);
    setNotice(null);

    try {
      if (published) {
        const updated = await updatePortfolio(userId, portfolio.id, { published: false });
        setPortfolio(updated);
        setPublished(false);
        setSavedPublished(false);
        setNotice('The portfolio is now private. The public address no longer shows it.');
        return;
      }

      if (!isValidPortfolioSlug(slug)) {
        throw new Error('Use a public address with 3–60 lowercase letters, numbers or hyphens.');
      }

      // Save the latest document first, then ask the database to publish. The
      // Postgres trigger re-checks the paid entitlement, so this cannot be
      // unlocked by a frontend-only check.
      const saved = await updatePortfolio(userId, portfolio.id, { title, slug, config });
      setPortfolio(saved);
      setSavedTitle(title);
      setSavedSlug(slug);
      setSavedConfig(config);

      const updated = await updatePortfolio(userId, portfolio.id, { published: true });
      setPortfolio(updated);
      setPublished(true);
      setSavedPublished(true);
      setNotice('Published. Your portfolio is live at its public address.');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "We couldn't change the publishing state.");
    } finally {
      setPublishing(false);
    }
  }

  function handleRefreshProfile() {
    if (!config) return;
    const ok = window.confirm(
      'Refresh the public details from your career profile? Theme, section order and project highlights are kept.',
    );
    if (!ok) return;
    const next = refreshPortfolioFromProfile(config, profile, email);
    setConfig(next);
    setAccentDraft(next.accentColor);
    setNotice('Public details refreshed from your career profile. Review them before publishing.');
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(portfolioPublicUrl(slug));
      setNotice('Public address copied.');
    } catch {
      setNotice('Copy failed. Select the address and copy it manually.');
    }
  }

  if (status === 'loading') {
    return (
      <div className={styles.page}>
        <div className="container">
          <div className={styles.stateCard} role="status" aria-live="polite">
            <span className="btn__spinner" aria-hidden="true" />
            <span>Loading your portfolio…</span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'missing' || !portfolio || !config) {
    return (
      <div className={styles.page}>
        <div className="container">
          <Link to="/dashboard/portfolio" className={styles.back}>
            <ArrowLeftIcon width={16} height={16} />
            All portfolios
          </Link>
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateMark} aria-hidden="true">
              <GlobeIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>We couldn&rsquo;t find that portfolio</h1>
            <p className={styles.stateText}>
              It may have been deleted, or the link belongs to a different account.
            </p>
            <Link to="/dashboard/portfolio" className="btn btn--primary">
              Back to your portfolios
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className={styles.page}>
        <div className="container">
          <Link to="/dashboard/portfolio" className={styles.back}>
            <ArrowLeftIcon width={16} height={16} />
            All portfolios
          </Link>
          <div className={styles.stateCard} role="alert">
            <span className={cx(styles.stateMark, styles.stateMarkError)} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>We couldn&rsquo;t load that portfolio</h1>
            <p className={styles.stateText}>{loadError ?? "Please try again."}</p>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setLoadError(null);
                setStatus('loading');
                setReloadKey((key) => key + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const availableAccents = ACCENT_PRESETS.filter((color) =>
    isAccentAccessible(color, config.theme),
  );

  return (
    <div className={styles.page}>
      <div className="container">
        <Link to="/dashboard/portfolio" className={styles.back}>
          <ArrowLeftIcon width={16} height={16} />
          All portfolios
        </Link>

        <header className={styles.head}>
          <div className={styles.headCopy}>
            <p className={styles.eyebrow}>Portfolio studio</p>
            <h1 className={styles.title}>
              Shape your <em className="serif-accent">public site.</em>
            </h1>
            <p className={styles.headText}>
              The content comes from your career profile. Choose what is public, how it looks and
              where each section sits.
            </p>
          </div>
          <div className={styles.headActions}>
            <span className={published ? styles.published : styles.draft}>
              {published ? 'Published' : 'Draft'}
            </span>
          </div>
        </header>

        {saveError ? <FormAlert>{saveError}</FormAlert> : null}
        {notice ? (
          <FormAlert tone="success" title="Portfolio updated">
            {notice}
          </FormAlert>
        ) : null}

        <div className={styles.workspace}>
          <div className={styles.editorColumn}>
            <section className={styles.panel} aria-labelledby="portfolio-basics-heading">
              <div className={styles.panelHead}>
                <h2 id="portfolio-basics-heading" className={styles.panelTitle}>
                  Address and identity
                </h2>
                <button type="button" className={styles.textButton} onClick={handleRefreshProfile}>
                  Refresh from career profile
                </button>
              </div>

              <div className={styles.fieldGrid}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Portfolio title</span>
                  <input
                    className={styles.input}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={120}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Public address</span>
                  <input
                    className={styles.input}
                    value={slug}
                    onChange={(event) => setSlug(event.target.value.toLowerCase())}
                    aria-invalid={!isValidPortfolioSlug(slug)}
                  />
                  <span className={styles.fieldHint}>
                    {isValidPortfolioSlug(slug)
                      ? portfolioPublicUrl(slug)
                      : '3–60 lowercase letters, numbers or hyphens.'}
                  </span>
                </label>
                <label className={cx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Profile image URL</span>
                  <input
                    className={styles.input}
                    value={config.profileImage}
                    onChange={(event) =>
                      setConfig({ ...config, profileImage: event.target.value })
                    }
                    placeholder="https://… or leave blank to use your profile photo"
                  />
                </label>
                <label className={cx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Headline</span>
                  <input
                    className={styles.input}
                    value={config.headline}
                    onChange={(event) => setConfig({ ...config, headline: event.target.value })}
                    placeholder="What you want the hero to say"
                  />
                </label>
                <label className={cx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>About</span>
                  <textarea
                    className={styles.textarea}
                    rows={4}
                    value={config.about}
                    onChange={(event) => setConfig({ ...config, about: event.target.value })}
                  />
                </label>
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="portfolio-theme-heading">
              <div className={styles.panelHead}>
                <h2 id="portfolio-theme-heading" className={styles.panelTitle}>
                  Theme and type
                </h2>
              </div>

              <div className={styles.themeGrid} role="group" aria-label="Portfolio theme">
                {PORTFOLIO_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={cx(
                      styles.themeCard,
                      config.theme === theme.id && styles.themeCardActive,
                    )}
                    aria-pressed={config.theme === theme.id}
                    onClick={() => setTheme(theme.id)}
                  >
                    <span className={styles.themeName}>{theme.name}</span>
                    <span className={styles.themeDescription}>{theme.description}</span>
                  </button>
                ))}
              </div>

              <div className={styles.fieldGrid}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Typography</span>
                  <select
                    className={styles.input}
                    value={config.typography}
                    onChange={(event) =>
                      setConfig({
                        ...config,
                        typography: event.target.value as PortfolioTypography,
                      })
                    }
                  >
                    {PORTFOLIO_TYPOGRAPHY.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {item.description}
                      </option>
                    ))}
                  </select>
                </label>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Accent colour</span>
                  <div className={styles.accentRow}>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={config.accentColor}
                      aria-label="Accent colour picker"
                      onChange={(event) => {
                        const value = event.target.value;
                        setAccentDraft(value);
                        applyAccent(value);
                      }}
                    />
                    <input
                      className={styles.input}
                      value={accentDraft}
                      onChange={(event) => {
                        setAccentDraft(event.target.value);
                        setAccentError(null);
                      }}
                      aria-label="Accent colour hex value"
                    />
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => applyAccent(accentDraft)}
                    >
                      Apply
                    </button>
                  </div>
                  <div className={styles.swatches}>
                    {availableAccents.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={cx(
                          styles.swatch,
                          config.accentColor === color && styles.swatchActive,
                        )}
                        style={{ backgroundColor: color }}
                        aria-label={`Use ${color}`}
                        onClick={() => applyAccent(color)}
                      />
                    ))}
                  </div>
                  {accentError ? (
                    <span className={styles.fieldError}>{accentError}</span>
                  ) : (
                    <span className={styles.fieldHint}>
                      {contrastRatio(
                        config.accentColor,
                        portfolioThemeMeta(config.theme).background,
                      ).toFixed(1)}
                      :1 against the theme background · 4.5:1 minimum.
                    </span>
                  )}
                </div>
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="portfolio-sections-heading">
              <div className={styles.panelHead}>
                <h2 id="portfolio-sections-heading" className={styles.panelTitle}>
                  Sections and order
                </h2>
                <p className={styles.panelNote}>Only enabled sections appear on the site.</p>
              </div>
              <ul className={styles.sectionList}>
                {config.sections.map((section, index) => (
                  <li key={section.id} className={styles.sectionRow}>
                    <label className={styles.sectionToggle}>
                      <input
                        type="checkbox"
                        checked={section.enabled}
                        onChange={(event) => toggleSection(index, event.target.checked)}
                      />
                      <span>{section.type}</span>
                    </label>
                    <span className={styles.sectionState}>
                      {sectionHasContent(config, section.type) ? 'Has content' : 'No public content'}
                    </span>
                    <div className={styles.sectionButtons}>
                      <button
                        type="button"
                        onClick={() => moveSection(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${section.type} up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(index, 1)}
                        disabled={index === config.sections.length - 1}
                        aria-label={`Move ${section.type} down`}
                      >
                        ↓
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.panel} aria-labelledby="portfolio-contact-heading">
              <div className={styles.panelHead}>
                <h2 id="portfolio-contact-heading" className={styles.panelTitle}>
                  Public contact details
                </h2>
                <p className={styles.panelNote}>
                  Email is hidden by default. Only ticked details can appear publicly.
                </p>
              </div>
              <ul className={styles.contactRows}>
                {(
                  [
                    ['email', 'Email', config.contact.email],
                    ['location', 'Location', config.contact.location],
                    ['website', 'Website', config.contact.website],
                    ['linkedin', 'LinkedIn', config.contact.linkedin],
                    ['github', 'GitHub', config.contact.github],
                  ] as const
                ).map(([key, label, value]) => (
                  <li key={key} className={styles.contactRow}>
                    <label className={styles.contactToggle}>
                      <input
                        type="checkbox"
                        checked={config.visibility[key]}
                        onChange={(event) =>
                          setConfig({
                            ...config,
                            visibility: { ...config.visibility, [key]: event.target.checked },
                          })
                        }
                      />
                      <span>Show</span>
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>{label}</span>
                      <input
                        className={styles.input}
                        value={value}
                        onChange={(event) =>
                          setConfig({
                            ...config,
                            contact: { ...config.contact, [key]: event.target.value },
                          })
                        }
                      />
                    </label>
                  </li>
                ))}
              </ul>
            </section>

            {config.snapshot.projects.length > 0 ? (
              <section className={styles.panel} aria-labelledby="portfolio-highlights-heading">
                <div className={styles.panelHead}>
                  <h2 id="portfolio-highlights-heading" className={styles.panelTitle}>
                    Project highlighting
                  </h2>
                  <p className={styles.panelNote}>Featured projects move first and get more space.</p>
                </div>
                <ul className={styles.highlightList}>
                  {config.snapshot.projects.map((project) => (
                    <li key={project.id}>
                      <label className={styles.sectionToggle}>
                        <input
                          type="checkbox"
                          checked={config.highlightedProjectIds.includes(project.id)}
                          onChange={() => toggleProject(project.id)}
                        />
                        <span>{project.name || 'Untitled project'}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className={styles.previewColumn} aria-label="Portfolio preview and publishing">
            <div className={styles.previewToolbar}>
              <div>
                <p className={styles.previewLabel}>Live preview</p>
                <p className={styles.previewTitle}>{seo?.title}</p>
                <p className={styles.previewDescription}>{seo?.description}</p>
              </div>
              <div className={styles.publishBox}>
                <p className={styles.publishState}>
                  {published ? 'Public' : 'Not published'}
                  {canPublish ? ' · subscription active' : ' · publishing locked'}
                </p>
                <div className={styles.publishActions}>
                  <button
                    type="button"
                    className={cx('btn btn--sm', published ? 'btn--secondary' : 'btn--primary')}
                    onClick={handlePublishToggle}
                    disabled={publishing}
                    aria-busy={publishing || undefined}
                  >
                    {publishing ? (
                      <>
                        <span className="btn__spinner" aria-hidden="true" />
                        Working…
                      </>
                    ) : published ? (
                      'Unpublish'
                    ) : (
                      'Publish portfolio'
                    )}
                  </button>
                  {published ? (
                    <a
                      href={`/p/${slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.viewLink}
                    >
                      Open public page
                    </a>
                  ) : null}
                </div>
                {!canPublish ? (
                  <p className={styles.publishNote}>
                    Publishing requires a verified paid entitlement. The server checks it again
                    when you publish. <Link to="/dashboard/premium">See Premium</Link>.
                  </p>
                ) : null}
              </div>
            </div>

            <div className={styles.urlRow}>
              <code>{portfolioPublicUrl(slug)}</code>
              <button type="button" className={styles.textButton} onClick={handleCopyUrl}>
                Copy
              </button>
            </div>

            <div className={styles.previewStage}>
              <PortfolioSite config={config} />
            </div>
          </aside>
        </div>

        <div className={styles.saveBar}>
          <p className={styles.saveStatus} role="status" aria-live="polite">
            {saving
              ? 'Saving…'
              : dirty
                ? 'You have unsaved changes.'
                : savedAt
                  ? `Saved at ${savedAt}.`
                  : 'All changes saved.'}
          </p>
          <div className={styles.saveActions}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => navigate('/dashboard/portfolio')}
            >
              Back to portfolios
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleSave}
              disabled={!dirty || saving}
              aria-busy={saving || undefined}
            >
              {saving ? (
                <>
                  <span className="btn__spinner" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <CheckIcon width={17} height={17} />
                  Save portfolio
                </>
              )}
            </button>
          </div>
        </div>

        <p className={styles.privacyNote}>
          <InfoIcon width={16} height={16} />
          <span>
            The public portfolio reads only the snapshot stored here. It never exposes your
            private career profile, interview answers or account details. Email is hidden unless
            you explicitly show it.
          </span>
        </p>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { FormAlert } from '../../components/ui/Form';
import { ArrowRightIcon, GlobeIcon, PlusIcon, StoryIcon } from '../../components/ui/Icons';
import { formatResumeDate } from '../../content/resumes';
import { usePageTitle } from '../../hooks/usePageTitle';
import { createPortfolioSlug, generatePortfolioConfig, portfolioPublicPath } from '../../lib/portfolioDocument';
import {
  createPortfolio,
  entitlementIsActive,
  getPortfolioEntitlement,
  listPortfolios,
} from '../../lib/portfolios';
import type { PortfolioEntitlementRow, PortfolioRow } from '../../lib/database.types';
import { getCareerProfile } from '../../lib/profile';
import { emptyProfile, hasProfileContent, type CareerProfile } from '../../lib/profileTypes';
import styles from './PortfolioStudioPage.module.css';

type Status = 'loading' | 'ready' | 'error';

export function PortfolioStudioPage() {
  usePageTitle('Portfolio websites');

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';
  const email = user?.email ?? '';

  const [portfolios, setPortfolios] = useState<PortfolioRow[]>([]);
  const [profile, setProfile] = useState<CareerProfile>(emptyProfile);
  const [entitlement, setEntitlement] = useState<PortfolioEntitlementRow | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    Promise.all([
      listPortfolios(userId),
      getPortfolioEntitlement(userId).catch(() => null),
      getCareerProfile(userId).catch(() => null),
    ])
      .then(([rows, entitlementRow, profileRow]) => {
        if (cancelled) return;
        setPortfolios(rows);
        setEntitlement(entitlementRow);
        setProfile(profileRow ?? emptyProfile());
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : "We couldn't load your portfolios.");
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  async function handleCreate() {
    if (!userId || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const config = generatePortfolioConfig(profile, email);
      const row = await createPortfolio({
        userId,
        slug: createPortfolioSlug(profile),
        title: profile.basics.fullName ? `${profile.basics.fullName} Portfolio` : 'My portfolio',
        config,
      });
      navigate(`/dashboard/portfolio/${row.id}/edit`);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "We couldn't create your portfolio.",
      );
    } finally {
      setCreating(false);
    }
  }

  const canPublish = entitlementIsActive(entitlement);
  const profileReady = hasProfileContent(profile);

  return (
    <div className={styles.page}>
      <div className="container">
        <header className={styles.head}>
          <div className={styles.headCopy}>
            <p className={styles.eyebrow}>Portfolio websites</p>
            <h1 className={styles.title}>
              Your work, <em className="serif-accent">on the web.</em>
            </h1>
            <p className={styles.headText}>
              Turn the career profile you already built into a public portfolio. Choose a theme,
              decide what is public, then publish it at its own address.
            </p>
          </div>
          <div className={styles.headActions}>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleCreate}
              disabled={creating || !userId}
            >
              {creating ? (
                <>
                  <span className="btn__spinner" aria-hidden="true" />
                  Creating…
                </>
              ) : (
                <>
                  <PlusIcon width={17} height={17} />
                  Create portfolio website
                </>
              )}
            </button>
          </div>
        </header>

        {createError ? <FormAlert>{createError}</FormAlert> : null}

        {!canPublish ? (
          <FormAlert tone="info" title="Publishing needs an active subscription">
            You can create and preview a portfolio now. Publishing is a paid feature and is
            verified on the server. Billing is not configured in this deployment yet, so no
            checkout is offered here.{' '}
            <Link to="/dashboard/premium">See the Premium plan</Link>.
          </FormAlert>
        ) : (
          <FormAlert tone="success" title="Portfolio publishing is active">
            Your subscription is verified on the server when you publish.
          </FormAlert>
        )}

        {!profileReady ? (
          <FormAlert tone="info" title="Your career profile is empty">
            A portfolio is generated from your career profile. Add some details in the{' '}
            <Link to="/dashboard/profile/interview">career interview</Link> or{' '}
            <Link to="/dashboard/profile/import/manual">manual editor</Link> first.
          </FormAlert>
        ) : null}

        <section className={styles.listSection} aria-labelledby="portfolio-list-heading">
          <div className={styles.sectionHead}>
            <h2 id="portfolio-list-heading" className={styles.sectionTitle}>
              Your portfolios
            </h2>
            {status === 'ready' ? (
              <p className={styles.count}>
                {portfolios.length} {portfolios.length === 1 ? 'portfolio' : 'portfolios'}
              </p>
            ) : null}
          </div>

          {status === 'loading' ? (
            <div className={styles.stateCard} role="status" aria-live="polite">
              <span className="btn__spinner" aria-hidden="true" />
              <span>Loading your portfolios…</span>
            </div>
          ) : status === 'error' ? (
            <div className={styles.stateCard} role="alert">
              <span className={styles.stateMark} aria-hidden="true">
                <StoryIcon width={22} height={22} />
              </span>
              <h3 className={styles.stateTitle}>We couldn&rsquo;t load your portfolios</h3>
              <p className={styles.stateText}>{loadError ?? "Nothing was changed."}</p>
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
          ) : portfolios.length === 0 ? (
            <div className={styles.empty}>
              <span className={styles.emptyMark} aria-hidden="true">
                <GlobeIcon width={26} height={26} />
              </span>
              <p className={styles.emptyEyebrow}>Nothing published yet</p>
              <h3 className={styles.emptyTitle}>
                Your portfolio starts with the profile you already have.
              </h3>
              <p className={styles.emptyText}>
                Create a website, pick one of three genuinely different themes, and choose exactly
                which details are public.
              </p>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleCreate}
                disabled={creating || !userId}
              >
                <PlusIcon width={17} height={17} />
                Create your first portfolio
              </button>
            </div>
          ) : (
            <ul className={styles.grid}>
              {portfolios.map((portfolio) => (
                <li key={portfolio.id}>
                  <article className={styles.card}>
                    <div className={styles.cardTop}>
                      <span className={styles.cardMark} aria-hidden="true">
                        <GlobeIcon width={19} height={19} />
                      </span>
                      <span className={portfolio.published ? styles.published : styles.draft}>
                        {portfolio.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <h3 className={styles.cardTitle}>{portfolio.title}</h3>
                    <p className={styles.cardSlug}>{portfolioPublicPath(portfolio.slug)}</p>
                    <p className={styles.cardDate}>
                      Updated <time dateTime={portfolio.updated_at}>{formatResumeDate(portfolio.updated_at)}</time>
                    </p>
                    <div className={styles.cardActions}>
                      <Link
                        to={`/dashboard/portfolio/${portfolio.id}/edit`}
                        className="btn btn--secondary btn--sm"
                      >
                        Edit portfolio
                        <ArrowRightIcon className="btn__icon" width={15} height={15} />
                      </Link>
                      {portfolio.published ? (
                        <a
                          href={portfolioPublicPath(portfolio.slug)}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.viewLink}
                        >
                          View public page
                        </a>
                      ) : null}
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PortfolioSite } from '../../components/portfolio/PortfolioSite';
import { useSeoMetadata } from '../../hooks/useSeoMetadata';
import type { PublicPortfolioRow } from '../../lib/database.types';
import { normalizePortfolioConfig, portfolioPublicUrl, portfolioSeo } from '../../lib/portfolioDocument';
import { getPublicPortfolioBySlug } from '../../lib/portfolios';
import { emptyProfile } from '../../lib/profileTypes';
import styles from './PublicPortfolioPage.module.css';

type Status = 'loading' | 'ready' | 'missing' | 'error';

export function PublicPortfolioPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [row, setRow] = useState<PublicPortfolioRow | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPublicPortfolioBySlug(slug)
      .then((portfolio) => {
        if (cancelled) return;
        if (!portfolio) {
          setStatus('missing');
          return;
        }
        setRow(portfolio);
        setStatus('ready');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : "We couldn't load that portfolio.");
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  const config = useMemo(
    () => (row ? normalizePortfolioConfig(row.config, emptyProfile(), '') : null),
    [row],
  );
  const seo = useMemo(() => {
    if (!config) return { title: 'Portfolio', description: 'A personal portfolio.' };
    return portfolioSeo(config, row?.title ?? 'Portfolio');
  }, [config, row?.title]);

  useSeoMetadata({
    title: status === 'missing' ? 'Portfolio not found' : seo.title,
    description: seo.description,
    image: config ? config.profileImage || config.snapshot.avatarUrl : undefined,
    url: row ? portfolioPublicUrl(row.slug) : undefined,
  });

  if (status === 'loading') {
    return (
      <main className={styles.state}>
        <span className="btn__spinner" aria-hidden="true" />
        <p>Opening portfolio…</p>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className={styles.state}>
        <p className={styles.eyebrow}>Something went wrong</p>
        <h1 className={styles.title}>We couldn&rsquo;t open that portfolio</h1>
        <p className={styles.text}>{error ?? 'Please try again.'}</p>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            setError(null);
            setStatus('loading');
            setReloadKey((key) => key + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  }

  if (status === 'missing' || !row || !config) {
    return (
      <main className={styles.state}>
        <p className={styles.eyebrow}>404</p>
        <h1 className={styles.title}>That portfolio isn&rsquo;t here</h1>
        <p className={styles.text}>
          The address may be wrong, or the portfolio may not be published.
        </p>
        <Link to="/" className="btn btn--primary">
          Go to the home page
        </Link>
      </main>
    );
  }

  return <PortfolioSite config={config} />;
}

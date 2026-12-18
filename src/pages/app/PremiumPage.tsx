import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { FormAlert } from '../../components/ui/Form';
import { CheckIcon, LockIcon, StoryIcon } from '../../components/ui/Icons';
import { FREE_FEATURES, PREMIUM_FEATURES, PREMIUM_PLAN } from '../../content/premium';
import { usePageTitle } from '../../hooks/usePageTitle';
import { cancelPremiumPlan, listPaymentOrders, startPremiumCheckout } from '../../lib/billing';
import type { PaymentOrderRow, PortfolioEntitlementRow } from '../../lib/database.types';
import { entitlementIsActive, getPortfolioEntitlement } from '../../lib/portfolios';
import styles from './PremiumPage.module.css';

type Status = 'loading' | 'ready' | 'error';

const DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const MONEY = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : DATE.format(date);
}

function formatAmount(amount: number, currency: string): string {
  if (currency === 'INR') return MONEY.format(amount / 100);
  return `${(amount / 100).toFixed(2)} ${currency}`;
}

export function PremiumPage() {
  usePageTitle('Premium');

  const { user } = useAuth();
  const userId = user?.id ?? '';

  const [entitlement, setEntitlement] = useState<PortfolioEntitlementRow | null>(null);
  const [orders, setOrders] = useState<PaymentOrderRow[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState<'upgrade' | 'cancel' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    Promise.all([getPortfolioEntitlement(userId), listPaymentOrders(userId)])
      .then(([entitlementRow, orderRows]) => {
        if (cancelled) return;
        setEntitlement(entitlementRow);
        setOrders(orderRows);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : "We couldn't load your billing details.");
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  const active = entitlementIsActive(entitlement);

  async function handleUpgrade() {
    if (busy) return;
    setBusy('upgrade');
    setActionError(null);
    setNotice(null);
    try {
      await startPremiumCheckout(PREMIUM_PLAN.id);
      setNotice('Payment verified on the server. Premium access is active.');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The payment could not be completed.');
      // The webhook may still have granted access; refresh the server state.
      setReloadKey((key) => key + 1);
    } finally {
      setBusy(null);
    }
  }

  async function handleCancel() {
    if (busy) return;
    const ok = window.confirm(
      'Cancel renewal? Your access stays active until the end of the paid period.',
    );
    if (!ok) return;
    setBusy('cancel');
    setActionError(null);
    setNotice(null);
    try {
      const updated = await cancelPremiumPlan();
      setEntitlement(updated);
      setNotice(
        'Renewal cancelled. Your access remains active until the end of the current period.',
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The plan could not be cancelled.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.page}>
      <div className="container">
        <header className={styles.head}>
          <div className={styles.headCopy}>
            <p className={styles.eyebrow}>Premium</p>
            <h1 className={styles.title}>
              Publish your work, <em className="serif-accent">on your terms.</em>
            </h1>
            <p className={styles.headText}>
              The profile, interview, resume editor and PDF export are free. Premium unlocks
              portfolio publishing and the deeper portfolio customization.
            </p>
          </div>
          <span className={active ? styles.activeBadge : styles.inactiveBadge}>
            {active ? 'Premium active' : 'Free plan'}
          </span>
        </header>

        {actionError ? <FormAlert>{actionError}</FormAlert> : null}
        {notice ? (
          <FormAlert tone="success" title="Billing updated">
            {notice}
          </FormAlert>
        ) : null}

        <div className={styles.layout}>
          <section className={styles.planCard} aria-labelledby="plan-heading">
            <p className={styles.planEyebrow}>Plan</p>
            <h2 id="plan-heading" className={styles.planName}>
              {PREMIUM_PLAN.name}
            </h2>
            <p className={styles.price}>
              <strong>{PREMIUM_PLAN.priceLabel}</strong>
              <span>{PREMIUM_PLAN.cadence}</span>
            </p>
            <p className={styles.planText}>{PREMIUM_PLAN.description}</p>

            <ul className={styles.featureList}>
              {PREMIUM_FEATURES.map((feature) => (
                <li key={feature}>
                  <CheckIcon width={15} height={15} />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={handleUpgrade}
              disabled={busy !== null}
              aria-busy={busy === 'upgrade' || undefined}
            >
              {busy === 'upgrade' ? (
                <>
                  <span className="btn__spinner" aria-hidden="true" />
                  Opening checkout…
                </>
              ) : active ? (
                'Extend another month'
              ) : (
                'Upgrade to Premium'
              )}
            </button>
            <p className={styles.planNote}>
              Payment is handled by Razorpay. Access is granted only after the server verifies the
              payment signature and amount.
            </p>
          </section>

          <div className={styles.rightColumn}>
            <section className={styles.statusCard} aria-labelledby="entitlement-heading">
              <div className={styles.statusHead}>
                <div>
                  <p className={styles.cardLabel}>Your access</p>
                  <h2 id="entitlement-heading" className={styles.cardTitle}>
                    {active ? 'Premium is active' : 'You are on the free plan'}
                  </h2>
                </div>
                <span className={active ? styles.statusDotActive : styles.statusDot} aria-hidden="true" />
              </div>

              {status === 'loading' ? (
                <p className={styles.statusText} role="status">
                  <span className="btn__spinner" aria-hidden="true" /> Checking your access…
                </p>
              ) : status === 'error' ? (
                <p className={styles.errorText} role="alert">
                  {loadError ?? "We couldn't load your billing details."}{' '}
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => {
                      setLoadError(null);
                      setStatus('loading');
                      setReloadKey((key) => key + 1);
                    }}
                  >
                    Try again
                  </button>
                </p>
              ) : (
                <>
                  <dl className={styles.statusList}>
                    <div>
                      <dt>Plan</dt>
                      <dd>{entitlement?.plan ?? 'Free'}</dd>
                    </div>
                    <div>
                      <dt>Access until</dt>
                      <dd>{formatDate(entitlement?.current_period_end ?? null)}</dd>
                    </div>
                    <div>
                      <dt>Renewal</dt>
                      <dd>
                        {entitlement?.cancel_at_period_end
                          ? 'Cancelled at period end'
                          : active
                            ? 'Renews when you buy again'
                            : 'Not active'}
                      </dd>
                    </div>
                    <div>
                      <dt>Last payment</dt>
                      <dd>{formatDate(entitlement?.last_payment_at ?? null)}</dd>
                    </div>
                  </dl>
                  {active && !entitlement?.cancel_at_period_end ? (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={handleCancel}
                      disabled={busy !== null}
                      aria-busy={busy === 'cancel' || undefined}
                    >
                      {busy === 'cancel' ? 'Cancelling…' : 'Cancel renewal'}
                    </button>
                  ) : null}
                  <Link to="/dashboard/portfolio" className={styles.inlineLink}>
                    Open portfolio studio
                  </Link>
                </>
              )}
            </section>

            <section className={styles.compareCard} aria-labelledby="compare-heading">
              <p className={styles.cardLabel}>Free vs Premium</p>
              <h2 id="compare-heading" className={styles.cardTitle}>
                What stays free
              </h2>
              <ul className={styles.freeList}>
                {FREE_FEATURES.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <p className={styles.compareNote}>
                Premium adds portfolio generation, publishing, premium themes and advanced
                customization.
              </p>
            </section>
          </div>
        </div>

        <section className={styles.history} aria-labelledby="history-heading">
          <div className={styles.historyHead}>
            <h2 id="history-heading" className={styles.historyTitle}>
              Payment history
            </h2>
            {status === 'ready' ? (
              <p className={styles.historyCount}>
                {orders.length} {orders.length === 1 ? 'payment' : 'payments'}
              </p>
            ) : null}
          </div>
          {status === 'ready' && orders.length === 0 ? (
            <p className={styles.emptyHistory}>
              <StoryIcon width={18} height={18} />
              No payments yet. Your first Premium purchase will appear here.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>{formatDate(order.created_at)}</td>
                      <td>{order.plan_id}</td>
                      <td>{formatAmount(order.amount, order.currency)}</td>
                      <td>
                        <span className={cxStatus(order.status)}>{order.status}</span>
                      </td>
                      <td className={styles.reference}>
                        {order.provider_payment_id ?? order.provider_order_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className={styles.securityNote}>
          <LockIcon width={16} height={16} />
          <span>
            Razorpay keys and webhook secrets stay in Supabase Edge Function secrets. The browser
            never receives them, and premium access is never granted from the checkout callback
            alone.
          </span>
        </p>
      </div>
    </div>
  );
}

function cxStatus(status: PaymentOrderRow['status']): string {
  if (status === 'paid') return styles.statusPaid;
  if (status === 'failed') return styles.statusFailed;
  return styles.statusPending;
}

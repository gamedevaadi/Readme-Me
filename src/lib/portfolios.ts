import type { PostgrestError } from '@supabase/supabase-js';
import type {
  Json,
  PortfolioEntitlementRow,
  PortfolioRow,
  PortfolioUpdate,
  PublicPortfolioRow,
} from './database.types';
import { publicPortfolioConfig } from './portfolioDocument';
import type { PortfolioConfig } from './portfolioTypes';
import { supabase } from './supabase';

const PORTFOLIO_COLUMNS =
  'id, user_id, slug, title, config, public_config, published, published_at, created_at, updated_at';
const ENTITLEMENT_COLUMNS =
  'user_id, status, plan, provider, provider_customer_id, provider_subscription_id, provider_plan_id, current_period_end, cancel_at_period_end, last_payment_at, created_at, updated_at';

export function describePortfolioError(error: unknown, fallback: string): string {
  const candidate = (error ?? {}) as Partial<PostgrestError> & { name?: string };
  const message = (candidate.message ?? '').toLowerCase();
  const code = candidate.code ?? '';

  if (
    candidate.name === 'AuthRetryableFetchError' ||
    /failed to fetch|networkerror|load failed|fetch failed/.test(message)
  ) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (message.includes('could not find the table') || code === 'PGRST205' || code === '42P01') {
    return "The portfolio database isn't ready yet. Apply the Chunk 6 migration in supabase/migrations and try again.";
  }
  if (code === '42501' || message.includes('portfolio subscription')) {
    return 'An active portfolio subscription is required to publish. Nothing was published.';
  }
  if (code === '23505' || message.includes('duplicate key')) {
    return 'That public address is already taken. Choose another one.';
  }
  if (code === '23514' || message.includes('violates check constraint')) {
    return 'Some portfolio details are not valid. Check the address and try again.';
  }
  if (code === 'PGRST301' || message.includes('jwt') || message.includes('not authenticated')) {
    return 'Your session has expired. Sign in again to continue.';
  }
  return fallback;
}

function asRow(value: unknown): PortfolioRow | null {
  return value && typeof value === 'object' && 'id' in value ? (value as PortfolioRow) : null;
}

export async function listPortfolios(userId: string): Promise<PortfolioRow[]> {
  const { data, error } = await supabase
    .from('portfolios')
    .select(PORTFOLIO_COLUMNS)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(describePortfolioError(error, "We couldn't load your portfolios."));
  return (data ?? []) as PortfolioRow[];
}

export async function getPortfolio(userId: string, id: string): Promise<PortfolioRow | null> {
  const { data, error } = await supabase
    .from('portfolios')
    .select(PORTFOLIO_COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(describePortfolioError(error, "We couldn't load that portfolio."));
  return asRow(data);
}

/** Public read through the sanitised definer view (published rows only). */
export async function getPublicPortfolioBySlug(slug: string): Promise<PublicPortfolioRow | null> {
  const { data, error } = await supabase
    .from('public_portfolios')
    .select('id, slug, title, config, published_at')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error(describePortfolioError(error, "We couldn't load that portfolio."));
  return (data as PublicPortfolioRow | null) ?? null;
}

export async function createPortfolio(input: {
  userId: string;
  slug: string;
  title: string;
  config: PortfolioConfig;
}): Promise<PortfolioRow> {
  const { data, error } = await supabase
    .from('portfolios')
    .insert({
      user_id: input.userId,
      slug: input.slug,
      title: input.title,
      config: input.config as unknown as Json,
      public_config: publicPortfolioConfig(input.config) as unknown as Json,
      published: false,
    })
    .select(PORTFOLIO_COLUMNS)
    .single();
  if (error || !asRow(data)) {
    throw new Error(describePortfolioError(error, "We couldn't create that portfolio."));
  }
  return data as PortfolioRow;
}

export interface PortfolioUpdateInput {
  title?: string;
  slug?: string;
  config?: PortfolioConfig;
  published?: boolean;
}

export async function updatePortfolio(
  userId: string,
  id: string,
  input: PortfolioUpdateInput,
): Promise<PortfolioRow> {
  const payload: PortfolioUpdate = {};
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.slug !== undefined) payload.slug = input.slug.trim();
  if (input.config !== undefined) {
    payload.config = input.config as unknown as Json;
    payload.public_config = publicPortfolioConfig(input.config) as unknown as Json;
  }
  if (input.published !== undefined) payload.published = input.published;

  const { data, error } = await supabase
    .from('portfolios')
    .update(payload)
    .eq('id', id)
    .eq('user_id', userId)
    .select(PORTFOLIO_COLUMNS)
    .single();
  if (error || !asRow(data)) {
    throw new Error(describePortfolioError(error, "We couldn't save that portfolio."));
  }
  return data as PortfolioRow;
}

export async function deletePortfolio(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('portfolios').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(describePortfolioError(error, "We couldn't delete that portfolio."));
}

export async function getPortfolioEntitlement(
  userId: string,
): Promise<PortfolioEntitlementRow | null> {
  const { data, error } = await supabase
    .from('portfolio_entitlements')
    .select(ENTITLEMENT_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    throw new Error(describePortfolioError(error, "We couldn't check portfolio access."));
  }
  return (data as PortfolioEntitlementRow | null) ?? null;
}

/** Display-only check; the database trigger is still the authority on publish. */
export function entitlementIsActive(row: PortfolioEntitlementRow | null): boolean {
  if (!row || row.status !== 'active') return false;
  if (!row.current_period_end) return true;
  return new Date(row.current_period_end).getTime() > Date.now();
}

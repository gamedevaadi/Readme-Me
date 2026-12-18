-- ============================================================================
-- Chunk 6 — public portfolio websites and paid publishing
--
-- `portfolios` holds one public snapshot per portfolio plus the customisation
-- choices. Only public-safe fields are copied into the snapshot; the career
-- profile itself stays private behind its own RLS policy.
--
-- `portfolio_entitlements` is written by a billing webhook/service role only.
-- Authenticated users can read their own entitlement, but cannot grant it.
-- A trigger checks the entitlement in Postgres whenever a portfolio becomes
-- published, so a frontend-only payment check can never unlock publishing.
--
-- Idempotent and safe to re-run.
-- ============================================================================

create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  config jsonb not null default '{}'::jsonb,
  public_config jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portfolios_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$'),
  constraint portfolios_title_length check (char_length(btrim(title)) between 1 and 120),
  constraint portfolios_config_is_object check (jsonb_typeof(config) = 'object'),
  constraint portfolios_public_config_is_object check (jsonb_typeof(public_config) = 'object')
);

alter table public.portfolios
  add column if not exists public_config jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'portfolios_public_config_is_object'
      and conrelid = 'public.portfolios'::regclass
  ) then
    alter table public.portfolios
      add constraint portfolios_public_config_is_object
      check (jsonb_typeof(public_config) = 'object');
  end if;
end
$$;

comment on table public.portfolios is
  'Portfolio websites owned by one auth user. Drafts are readable only by the owner; the public view exposes sanitised published snapshots.';

create index if not exists portfolios_user_id_updated_at_idx
  on public.portfolios (user_id, updated_at desc);
create index if not exists portfolios_published_idx
  on public.portfolios (published, published_at desc)
  where published = true;

create table if not exists public.portfolio_entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'inactive',
  plan text,
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portfolio_entitlements_status_check
    check (status in ('inactive', 'active', 'past_due', 'canceled'))
);

comment on table public.portfolio_entitlements is
  'Paid portfolio entitlement. Only a trusted billing webhook or service role should write this table.';

-- ----------------------------------------------------------------------------
-- updated_at / published_at are maintained by the database.
-- ----------------------------------------------------------------------------
drop trigger if exists portfolios_set_updated_at on public.portfolios;
create trigger portfolios_set_updated_at
  before update on public.portfolios
  for each row
  execute function public.set_updated_at();

drop trigger if exists portfolio_entitlements_set_updated_at on public.portfolio_entitlements;
create trigger portfolio_entitlements_set_updated_at
  before update on public.portfolio_entitlements
  for each row
  execute function public.set_updated_at();

create or replace function public.set_portfolio_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.published then
      new.published_at = now();
    end if;
  elsif new.published and not old.published then
    new.published_at = now();
  elsif not new.published then
    new.published_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists portfolios_set_published_at on public.portfolios;
create trigger portfolios_set_published_at
  before insert or update of published on public.portfolios
  for each row
  execute function public.set_portfolio_published_at();

-- ----------------------------------------------------------------------------
-- Server-side entitlement check. The browser cannot satisfy this by lying:
-- it runs inside Postgres as the row is written.
-- ----------------------------------------------------------------------------
create or replace function public.enforce_portfolio_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.published then
    if not exists (
      select 1
      from public.portfolio_entitlements entitlement
      where entitlement.user_id = new.user_id
        and entitlement.status = 'active'
        and (entitlement.current_period_end is null or entitlement.current_period_end > now())
    ) then
      raise exception 'An active portfolio subscription is required to publish this portfolio.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists portfolios_enforce_entitlement on public.portfolios;
create trigger portfolios_enforce_entitlement
  before insert or update of published on public.portfolios
  for each row
  execute function public.enforce_portfolio_entitlement();

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.portfolios enable row level security;
alter table public.portfolio_entitlements enable row level security;

revoke all on table public.portfolios from public, anon, authenticated;
grant select, insert, update, delete on table public.portfolios to authenticated;

drop policy if exists "Anyone can read published portfolios" on public.portfolios;
drop policy if exists "Users can read their own portfolios" on public.portfolios;
create policy "Users can read their own portfolios"
  on public.portfolios
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own portfolios" on public.portfolios;
create policy "Users can create their own portfolios"
  on public.portfolios
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own portfolios" on public.portfolios;
create policy "Users can update their own portfolios"
  on public.portfolios
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own portfolios" on public.portfolios;
create policy "Users can delete their own portfolios"
  on public.portfolios
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.portfolio_entitlements from public, anon, authenticated;
grant select on table public.portfolio_entitlements to authenticated;

drop policy if exists "Users can read their own portfolio entitlement" on public.portfolio_entitlements;
create policy "Users can read their own portfolio entitlement"
  on public.portfolio_entitlements
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- Public surface: a definer view exposes only published rows and only the
-- sanitised public_config column. Anonymous visitors never read the base table.
-- ----------------------------------------------------------------------------
create or replace view public.public_portfolios
with (security_invoker = false)
as
select
  portfolio.id,
  portfolio.slug,
  portfolio.title,
  portfolio.public_config as config,
  portfolio.published_at
from public.portfolios portfolio
join public.portfolio_entitlements entitlement
  on entitlement.user_id = portfolio.user_id
where portfolio.published = true
  and entitlement.status = 'active'
  and (entitlement.current_period_end is null or entitlement.current_period_end > now());

comment on view public.public_portfolios is
  'Read-only public portfolio surface. Exposes only published rows with an active entitlement and the sanitised public_config.';

revoke all on public.public_portfolios from public, anon, authenticated;
grant select on public.public_portfolios to anon, authenticated;

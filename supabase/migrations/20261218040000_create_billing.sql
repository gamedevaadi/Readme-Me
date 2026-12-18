-- ============================================================================
-- Chunk 7 — Razorpay billing records
--
-- The browser can read its own payment history, but it cannot create or change
-- orders/events. Supabase Edge Functions use the service role to write here
-- after verifying Razorpay signatures server-side.
--
-- The existing portfolio_entitlements table stays the single source of paid
-- access. This migration only adds lifecycle fields used by billing.
--
-- Idempotent and safe to re-run.
-- ============================================================================

alter table public.portfolio_entitlements
  add column if not exists cancel_at_period_end boolean not null default false;
alter table public.portfolio_entitlements
  add column if not exists last_payment_at timestamptz;
alter table public.portfolio_entitlements
  add column if not exists provider_plan_id text;

create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'razorpay',
  provider_order_id text not null unique,
  provider_payment_id text,
  provider_subscription_id text,
  plan_id text not null,
  amount integer not null,
  currency text not null default 'INR',
  status text not null default 'created',
  receipt text,
  notes jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_orders_amount_positive check (amount > 0),
  constraint payment_orders_currency_length check (char_length(currency) = 3),
  constraint payment_orders_status_check
    check (status in ('created', 'paid', 'failed', 'refunded', 'expired')),
  constraint payment_orders_notes_is_object check (jsonb_typeof(notes) = 'object')
);

comment on table public.payment_orders is
  'Razorpay orders created by the server. Users can read their own history; only the service role writes.';

create index if not exists payment_orders_user_id_created_at_idx
  on public.payment_orders (user_id, created_at desc);
create index if not exists payment_orders_status_idx
  on public.payment_orders (status, created_at desc);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'razorpay',
  provider_event_id text not null unique,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payment_events_payload_is_object check (jsonb_typeof(payload) = 'object')
);

comment on table public.payment_events is
  'Idempotency log for verified Razorpay webhooks. Service role only.';

drop trigger if exists payment_orders_set_updated_at on public.payment_orders;
create trigger payment_orders_set_updated_at
  before update on public.payment_orders
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS: history is owner-readable; nothing is browser-writable.
-- ----------------------------------------------------------------------------
alter table public.payment_orders enable row level security;
alter table public.payment_events enable row level security;

revoke all on table public.payment_orders from public, anon, authenticated;
grant select on table public.payment_orders to authenticated;

drop policy if exists "Users can read their own payment orders" on public.payment_orders;
create policy "Users can read their own payment orders"
  on public.payment_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.payment_events from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Atomic entitlement grant. Called only by verified server-side billing code;
-- the execute privilege is deliberately not given to anon/authenticated.
-- ----------------------------------------------------------------------------
create or replace function public.grant_portfolio_entitlement(
  p_user_id uuid,
  p_days integer,
  p_provider text default 'razorpay',
  p_payment_id text default null,
  p_subscription_id text default null,
  p_plan_id text default 'premium'
)
returns public.portfolio_entitlements
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.portfolio_entitlements;
begin
  if p_days < 1 or p_days > 3650 then
    raise exception 'Invalid entitlement duration';
  end if;

  insert into public.portfolio_entitlements (
    user_id, status, plan, provider, provider_subscription_id,
    current_period_end, last_payment_at, cancel_at_period_end
  )
  values (
    p_user_id, 'active', p_plan_id, p_provider, p_subscription_id,
    now() + make_interval(days => p_days), now(), false
  )
  on conflict (user_id) do update set
    status = 'active',
    plan = excluded.plan,
    provider = excluded.provider,
    provider_subscription_id = coalesce(
      excluded.provider_subscription_id,
      public.portfolio_entitlements.provider_subscription_id
    ),
    current_period_end = greatest(
      coalesce(public.portfolio_entitlements.current_period_end, now()),
      now()
    ) + make_interval(days => p_days),
    last_payment_at = now(),
    cancel_at_period_end = false
  returning * into result;

  return result;
end;
$$;

revoke all on function public.grant_portfolio_entitlement(uuid, integer, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.grant_portfolio_entitlement(uuid, integer, text, text, text, text)
  to service_role;

-- Completes a paid order once. The order update and entitlement grant happen in
-- one transaction, so a retry cannot extend the entitlement twice.
create or replace function public.complete_payment_order(
  p_order_id uuid,
  p_payment_id text,
  p_days integer
)
returns public.portfolio_entitlements
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.payment_orders;
  result public.portfolio_entitlements;
begin
  update public.payment_orders
    set status = 'paid',
        provider_payment_id = coalesce(p_payment_id, provider_payment_id),
        paid_at = now()
    where id = p_order_id
      and status <> 'paid'
    returning * into order_row;

  if order_row.id is null then
    select * into order_row from public.payment_orders where id = p_order_id;
    if order_row.id is null then
      raise exception 'Payment order not found';
    end if;
    select * into result from public.portfolio_entitlements where user_id = order_row.user_id;
    return result;
  end if;

  result := public.grant_portfolio_entitlement(
    order_row.user_id,
    p_days,
    'razorpay',
    coalesce(p_payment_id, order_row.provider_payment_id),
    order_row.provider_subscription_id,
    order_row.plan_id
  );
  return result;
end;
$$;

revoke all on function public.complete_payment_order(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.complete_payment_order(uuid, text, integer)
  to service_role;

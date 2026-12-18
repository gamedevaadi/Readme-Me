-- ============================================================================
-- Chunk 2 — user-owned resumes
--
-- One table, owned per user, protected by Row Level Security. The browser only
-- ever talks to Postgres through the publishable key, so RLS is the boundary
-- that stops one account from reading or changing another account's resumes.
-- ============================================================================

create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  target_role text,
  template_id text not null default 'ledger',
  status text not null default 'draft',
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resumes_title_length check (char_length(btrim(title)) between 1 and 120),
  constraint resumes_target_role_length check (target_role is null or char_length(target_role) <= 120),
  constraint resumes_template_id_check check (template_id in ('ledger', 'column', 'editorial', 'grid', 'monograph')),
  constraint resumes_status_check check (status in ('draft', 'in_progress', 'ready')),
  constraint resumes_content_is_object check (jsonb_typeof(content) = 'object')
);

comment on table public.resumes is
  'Resumes owned by a single auth user. Read and written only by their owner (RLS).';

-- Dashboard lists "my resumes, most recently updated first".
create index if not exists resumes_user_id_updated_at_idx
  on public.resumes (user_id, updated_at desc);

-- ----------------------------------------------------------------------------
-- updated_at is maintained by the database so it cannot drift from writes.
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists resumes_set_updated_at on public.resumes;
create trigger resumes_set_updated_at
  before update on public.resumes
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.resumes enable row level security;

-- Start from zero privileges, then hand authenticated users only the four
-- operations the policies below allow. Anonymous requests get nothing.
revoke all on table public.resumes from public, anon, authenticated;
grant select, insert, update, delete on table public.resumes to authenticated;

drop policy if exists "Users can read their own resumes" on public.resumes;
create policy "Users can read their own resumes"
  on public.resumes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own resumes" on public.resumes;
create policy "Users can create their own resumes"
  on public.resumes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own resumes" on public.resumes;
create policy "Users can update their own resumes"
  on public.resumes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own resumes" on public.resumes;
create policy "Users can delete their own resumes"
  on public.resumes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

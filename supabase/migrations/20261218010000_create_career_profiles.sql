-- ============================================================================
-- Chunk 3 — structured career profiles
--
-- One profile per user. Scalar basics live in columns; repeatable sections
-- (experience, education, skills, certifications, projects) live in JSONB
-- arrays. Every imported or manually entered item carries its own `source`
-- and `confirmed` flag so the UI can always tell imported data apart from
-- data the person typed or confirmed. `field_sources` does the same for the
-- scalar fields, and `sources` is a short history of imports.
--
-- Like resumes, the table is owned per user and guarded by Row Level Security.
-- ============================================================================

create table if not exists public.career_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  headline text,
  location text,
  bio text,
  website text,
  linkedin_url text,
  github_username text,
  avatar_url text,
  field_sources jsonb not null default '{}'::jsonb,
  experience jsonb not null default '[]'::jsonb,
  education jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  projects jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint career_profiles_full_name_length check (full_name is null or char_length(btrim(full_name)) between 1 and 120),
  constraint career_profiles_headline_length check (headline is null or char_length(btrim(headline)) between 1 and 160),
  constraint career_profiles_location_length check (location is null or char_length(btrim(location)) between 1 and 120),
  constraint career_profiles_bio_length check (bio is null or char_length(btrim(bio)) between 1 and 2000),
  constraint career_profiles_website_length check (website is null or char_length(website) between 1 and 300),
  constraint career_profiles_linkedin_url_length check (linkedin_url is null or char_length(linkedin_url) between 1 and 300),
  constraint career_profiles_github_username_length check (github_username is null or github_username ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'),
  constraint career_profiles_avatar_url_length check (avatar_url is null or char_length(avatar_url) between 1 and 500),
  constraint career_profiles_field_sources_is_object check (jsonb_typeof(field_sources) = 'object'),
  constraint career_profiles_experience_is_array check (jsonb_typeof(experience) = 'array' and jsonb_array_length(experience) <= 50),
  constraint career_profiles_education_is_array check (jsonb_typeof(education) = 'array' and jsonb_array_length(education) <= 30),
  constraint career_profiles_skills_is_array check (jsonb_typeof(skills) = 'array' and jsonb_array_length(skills) <= 100),
  constraint career_profiles_certifications_is_array check (jsonb_typeof(certifications) = 'array' and jsonb_array_length(certifications) <= 50),
  constraint career_profiles_projects_is_array check (jsonb_typeof(projects) = 'array' and jsonb_array_length(projects) <= 100),
  constraint career_profiles_sources_is_array check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) <= 30)
);

comment on table public.career_profiles is
  'Structured career profile owned by one auth user. Imported and manual data is labelled per field and per item (RLS).';

-- ----------------------------------------------------------------------------
-- updated_at is maintained by the database (reuses public.set_updated_at from
-- the resumes migration).
-- ----------------------------------------------------------------------------
drop trigger if exists career_profiles_set_updated_at on public.career_profiles;
create trigger career_profiles_set_updated_at
  before update on public.career_profiles
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security: exactly like resumes — start from zero privileges and
-- grant authenticated users only the four operations their own rows allow.
-- ----------------------------------------------------------------------------
alter table public.career_profiles enable row level security;

revoke all on table public.career_profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.career_profiles to authenticated;

drop policy if exists "Users can read their own career profile" on public.career_profiles;
create policy "Users can read their own career profile"
  on public.career_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own career profile" on public.career_profiles;
create policy "Users can create their own career profile"
  on public.career_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own career profile" on public.career_profiles;
create policy "Users can update their own career profile"
  on public.career_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own career profile" on public.career_profiles;
create policy "Users can delete their own career profile"
  on public.career_profiles
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

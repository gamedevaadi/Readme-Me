-- ============================================================================
-- Chunk 4 — conversational career interview
--
-- One JSONB document per career profile holds the interview result: the raw
-- turns exactly as the person answered them, the normalised extras that do not
-- fit the Chunk 3 columns (achievements, leadership, volunteering, additional
-- information) and the list of information that is still missing. Keeping it
-- beside the structured profile means an answer can always be traced back to
-- what the person actually said.
--
-- Idempotent and safe to re-run.
-- ============================================================================

alter table public.career_profiles
  add column if not exists interview_data jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'career_profiles_interview_data_is_object'
      and conrelid = 'public.career_profiles'::regclass
  ) then
    alter table public.career_profiles
      add constraint career_profiles_interview_data_is_object
      check (jsonb_typeof(interview_data) = 'object');
  end if;
end
$$;

comment on column public.career_profiles.interview_data is
  'Chunk 4 interview result: raw turns, normalised extras and missing-information flags (owned by the user via RLS on the row).';

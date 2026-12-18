# Career Profile — landing page, auth, dashboard & profile import

The public landing page and the signed-in workspace for an AI career profile and resume builder.
This repository currently contains **Chunk 1** (landing page), **Chunk 2** (authentication and
the user dashboard), **Chunk 3** (structured career profile with GitHub, LinkedIn and manual
import), **Chunk 4** (the conversational career interview), **Chunk 5** (resume generation,
editing, templates and PDF export) and **Chunk 6** (portfolio website generation, themes,
publishing and the paid-publishing gate).

## Run it

```bash
npm install
npm run dev     # local dev server (Vite, http://localhost:5173)
npm run build   # tsc -b && vite build
npm run lint    # oxlint
npm run preview # serve the production build
```

### 1. Environment

Copy `.env.example` to `.env.local` and fill in the project values:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Both values end up in the browser bundle on purpose: the publishable key only grants what Row
Level Security allows. Never put a `service_role` or `sb_secret_…` key in a `VITE_*` variable.
`.env.local` is ignored by git (`*.local`).

### 2. Database

Apply the migrations once to the Supabase project:

- Supabase SQL Editor: paste and run `supabase/migrations/20261218000000_create_resumes.sql`,
  `supabase/migrations/20261218010000_create_career_profiles.sql`,
  `supabase/migrations/20261218020000_add_interview_data.sql`,
  `supabase/migrations/20261218030000_create_portfolios.sql` and
  `supabase/migrations/20261218040000_create_billing.sql` (in that order), or
- Supabase CLI (linked to the project): `supabase db push`.

They create the resume, career-profile, portfolio, entitlement and billing tables, the public
portfolio view, their triggers and Row Level Security policies (see below). The migrations are
idempotent and safe to re-run.

### 3. Supabase Auth settings

- **Site URL** and **Redirect URLs** (Authentication → URL Configuration): the app sends people
  back to `<origin>/auth/callback`, `<origin>/reset-password` and `<origin>/auth/callback` after
  email links. Add `http://localhost:5173/**` for local work and your production origin
  (`https://your-domain/**`) before deploying. The local project currently has Site URL
  `http://localhost:5173` and allowed redirects `http://localhost:5173/**`,
  `http://127.0.0.1:5173/**`.
- **Email**: Email provider is enabled. With “Confirm email” off, sign-up returns a session
  immediately; with it on, the sign-up page shows a “check your inbox” step and the confirmation
  link lands on `/auth/callback`.
- **Google**: the Google provider is enabled in the project; no code changes are needed for the
  “Continue with Google” button. Redirect URLs above must include the app origin.
- **Password recovery**: the reset email links to `/reset-password#…`; the page only shows the
  form when a real recovery session is present, otherwise it explains that the link has expired
  or was already used.

Supabase's built-in email sender is fine for development but heavily rate-limited; configure
custom SMTP before relying on sign-up confirmation or password reset in production.

### 4. Razorpay Edge Functions

The payment code runs as Supabase Edge Functions, never in the Vite bundle. Set the secrets with the
Supabase CLI (or Dashboard → Edge Functions → Secrets):

```bash
supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=...
supabase functions deploy razorpay-create-order razorpay-verify-payment razorpay-cancel
supabase functions deploy razorpay-webhook --no-verify-jwt
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically to hosted functions.
Configure the Razorpay webhook URL as
`https://<project-ref>.supabase.co/functions/v1/razorpay-webhook` and subscribe to payment and
subscription events. Without these secrets the app shows a clear "Razorpay is not configured"
message and never grants premium access.

## Routes

| Route                               | What it is                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `/`                                 | Landing page: hero, how it works, product features, templates, portfolio, pricing            |
| `/#product` etc.                    | In-page anchors (`product`, `how-it-works`, `templates`, `portfolio`, `pricing`)             |
| `/get-started`                      | Marketing CTA: opens `/sign-up` when signed out, `/dashboard` when signed in                 |
| `/sign-in`                          | Email + password sign-in, “Continue with Google”, link to password reset                     |
| `/sign-up`                          | Account creation (name, email, password) with validation and confirmation step when required |
| `/forgot-password`                  | Requests a password-reset email; shows a neutral “check your inbox” confirmation             |
| `/reset-password`                   | Chooses a new password from a recovery link; explains when the link is inactive              |
| `/auth/callback`                    | Landing point for Google OAuth and email links; routes to the dashboard or an error state    |
| `/dashboard`                        | **Protected.** Dashboard: welcome, new-resume CTA, resume cards, empty state                 |
| `/dashboard/resumes/:resumeId/edit` | **Protected.** Split-screen resume editor: sections on the left, A4 preview, templates and PDF on the right |
| `/dashboard/portfolio`             | **Protected.** Portfolio studio: create and manage public portfolio websites                     |
| `/dashboard/portfolio/:id/edit`    | **Protected.** Portfolio editor: theme, typography, sections, visibility, preview and publishing   |
| `/dashboard/premium`               | **Protected.** Plan comparison, Razorpay checkout, access status, cancellation and payment history  |
| `/p/:slug`                         | **Public.** Published portfolio website (standalone, no marketing chrome)                          |
| `/dashboard/profile`               | **Protected.** Career profile overview, provenance labels and the three import options        |
| `/dashboard/profile/interview`     | **Protected.** Conversational career interview with saved progress and structured results     |
| `/dashboard/profile/import/github`  | **Protected.** GitHub lookup → repository selection → editable review → save                 |
| `/dashboard/profile/import/linkedin`| **Protected.** LinkedIn PDF or data-export ZIP upload → editable review → save               |
| `/dashboard/profile/import/manual`  | **Protected.** Manual editor for every profile section, including gaps left by imports       |
| `/privacy`, `/terms`                | Legal placeholders — no binding policy/terms exist yet                                       |
| `/contact`                          | Contact placeholder — channels are marked as pending                                         |
| `*`                                 | Not-found page                                                                               |

Signed-out visits to `/dashboard…` redirect to `/sign-in` and return to the intended page after
sign-in. Signed-in visits to `/sign-in`, `/sign-up` and `/forgot-password` redirect to the
dashboard (or the remembered destination).

## How authentication works

- `src/lib/supabase.ts` creates the single Supabase client (`persistSession`, automatic token
  refresh, `detectSessionInUrl`, implicit flow so email links work in any browser).
- `src/auth/AuthProvider.tsx` owns the session, mirrors `onAuthStateChange` into React state and
  exposes sign-in, sign-up, Google OAuth, password reset request, password update and sign-out.
- `src/auth/guards.tsx` provides `RequireAuth`, `GuestOnly` and `GetStartedRedirect`.
- `PASSWORD_RECOVERY` events set a per-tab recovery flag (`sessionStorage`), which is what unlocks
  the reset form; the flag is cleared after the password is changed or on sign-out.
- Post-login redirects only accept same-origin paths (`src/lib/redirect.ts`); auth pages are
  rejected to prevent loops. The Google destination is remembered for the round trip.
- Errors from Supabase are translated into plain sentences in `src/lib/authErrors.ts`; raw
  provider messages are never shown.
- The marketing header/footer are session-aware: signed-in visitors see “Open dashboard” instead
  of “Sign in / Get started”. The workspace shell (`AppLayout`) shows the account, a log-out
  button (local session only) and a compact footer.

## How profile import works

- **GitHub** uses GitHub's public REST API by username (`src/lib/github.ts`) — no sign-in or token
  is needed. It reads the public name, username, avatar, bio, location, website and owned public
  repositories. Repositories start unticked; only the ones the person selects become projects.
  Repository languages are fetched for the selected repos (bounded, with graceful fallback) and
  stored as project metadata. They are never turned into skills or treated as a skill level.
- **LinkedIn** never scrapes the profile or asks for a LinkedIn password. There is no LinkedIn OAuth
  client configured, so the supported routes are the two files LinkedIn lets a person download:
  the profile PDF (`src/lib/linkedinPdf.ts`, parsed by `linkedinPdfParser.ts`) and the data export
  ZIP (`src/lib/linkedinExport.ts`, reading only Profile/Positions/Education/Skills/Certifications
  CSVs). The PDF is read locally with pdf.js, loaded on demand. Extracted data is editable and must
  be reviewed before saving.
- **Manual entry** (`/dashboard/profile/import/manual`) edits every basic field and every list
  section, and is the place to fill in anything an import left blank.
- Every imported value is shown in a review step with an include checkbox. Existing values are
  kept unless the person explicitly ticks to replace them, and items already in the profile start
  unticked to avoid duplicates. Nothing is saved until “Confirm and save”.
- Imported fields and items record `source` and `confirmed` metadata; anything the person edits or
  types becomes `manual`. The profile overview renders this as provenance badges, so imported and
  user-confirmed data are always distinguishable.
- Missing details are never invented: parsers leave fields blank when they cannot read them, and
  warnings explain what was skipped. Both LinkedIn file flavours and GitHub lookups show loading
  states and plain-language errors (rate limits, bad files, unreadable dates, offline, …).

## Data & security

`public.resumes` (see `supabase/migrations/20261218000000_create_resumes.sql`):

| Column                     | Notes                                                          |
| -------------------------- | -------------------------------------------------------------- |
| `id`                       | `uuid`, generated                                              |
| `user_id`                  | `uuid not null` → `auth.users(id)` `on delete cascade`         |
| `title`                    | trimmed, 1–120 characters                                      |
| `target_role`              | optional, ≤ 120 characters                                     |
| `template_id`              | one of `ledger`, `column`, `editorial`, `grid`, `monograph`    |
| `status`                   | `draft` (default), `in_progress`, `ready`                      |
| `content`                  | `jsonb` object, defaults to `{}` (reserved for the builder)    |
| `created_at`/`updated_at`  | `timestamptz`; `updated_at` is maintained by a trigger         |

- RLS is enabled. `anon` has no table privileges; `authenticated` may select/insert/update/delete
  only rows where `(select auth.uid()) = user_id`. Every client query also filters by `user_id`,
  and updates/deletes by `id`, as defence in depth.
- The dashboard loads rows with `order=updated_at.desc`. Creating inserts a real row and opens
  its edit screen; duplication copies title (plus “ (copy)”, kept inside the 120-character
  limit), target role, template, status and content into a new row; deleting asks for
  confirmation first and removes the row permanently.
- The edit screen saves title, target role and template, validates them before sending, and warns
  about unsaved changes before a tab is closed. Status is read-only until the builder exists.
- No sample or seeded resume records are created anywhere. Every card on a dashboard is a row
  owned by that signed-in account.

`public.career_profiles` (see `supabase/migrations/20261218010000_create_career_profiles.sql`) holds one
row per user: scalar basics in columns, `field_sources` for scalar provenance, JSONB arrays for
experience, education, skills, certifications and projects, and a short `sources` import history.
Each item carries its own `source`/`confirmed` metadata. RLS mirrors `resumes`: only the owning
`authenticated` user can read or change their row.

## Structure

```
src/
  App.tsx                  routes + ScrollToHash (scroll to section or top on navigation)
  main.tsx                 fonts, global CSS, BrowserRouter, AuthProvider
  styles/                  tokens.css (palette, type, spacing, motion), base.css (reset, utilities)
  content/                 landing copy, info page copy, resume statuses/date formatting
  data/sampleProfile.ts    the fictional persona used by every landing preview
  auth/                    AuthProvider, auth-context (useAuth), guards
  lib/                     supabase client, database.types, resumes/profile data access, profile
                           types/validation/import/edit, GitHub lookup, LinkedIn PDF/export parsers,
                           auth/resume error messages, redirect safety, validation, user helpers
  hooks/                   useActiveSection, usePageTitle
  components/
    layout/                SiteLayout, SiteHeader, SiteFooter, AppLayout (workspace shell)
    auth/                  AuthShell (split layout for auth pages)
    resumes/               ResumeDetailsFields, CreateResumeModal, DeleteResumeDialog
    profile/               ProfileForm, ProvenanceBadge, ProfileCallout
    templates/             TemplatePreview (five resume designs), TemplateDialog (native <dialog>)
    ui/                    Icons, Form (TextField, PasswordField, SelectField, FormAlert), Modal,
                           Brand, FullPageLoader, Reveal, SectionIntro
  pages/
    LandingPage, InfoPage
    auth/                  SignInPage, SignUpPage, ForgotPasswordPage, ResetPasswordPage,
                           AuthCallbackPage, shared auth.module.css
    app/                   DashboardPage, ResumeEditorPage, ProfilePage, GithubImportPage,
                           LinkedinImportPage, ManualProfilePage
  sections/                Hero, Process, Features, Templates, Portfolio, Pricing
supabase/migrations/       SQL migrations for resumes, career profiles, interviews and portfolios (+ RLS)
public/favicon.svg
```

## Design notes

- Palette and type live in `src/styles/tokens.css`. The base palette's secondary grey `#77766E`
  falls below WCAG AA for small text on ivory, so body copy uses `--color-text-muted` (`#63625B`)
  while `#77766E` is kept for secondary accents; small text on dark uses the `--color-on-dark-*`
  tokens. Destructive actions use the darker `--color-danger` tokens.
- No blue or purple, restrained radii, short transitions that respect `prefers-reduced-motion`.
- All landing-page resume, portfolio, GitHub and LinkedIn visuals are built in HTML/CSS from the
  fictional “Amara Okafor” sample profile. Every preview is labelled as sample content; nothing is
  presented as real user data or a live product screenshot. The signed-in dashboard never shows
  sample data.
- “Career Profile” is a working title and is tagged as such in the header, auth pages and footers.
- Dialogs use a native `<dialog>` (`Modal`, `TemplateDialog`) for browser-managed focus trapping,
  Escape to close, backdrop click and focus restoration. On small screens the create dialog hides
  helper text so its fields and buttons fit on one phone screen.
- The dashboard empty state uses the agreed copy (“Your next opportunity starts here.” / “Let’s
  create your first professional resume.”) with a single clear CTA.

## How the career interview works

- `/dashboard/profile/interview` asks one question at a time. It starts with “Let’s get to know you.
  What are you currently studying or working on?” and branches into education or work follow-ups
  only when the answer calls for them.
- The interview engine (`src/lib/interviewEngine.ts`) is deterministic and local: it decides the
  next useful question from the answers so far. No answer is sent to a third-party AI service.
- Questions already answered by a GitHub/LinkedIn import or the existing profile are skipped, and
  optional topics can be skipped explicitly.
- Progress is saved automatically in `localStorage` for the signed-in user after every answer, so a
  reload, Pause or “Save & exit” resumes the same draft. Drafts expire after 60 days.
- On completion the structured result is saved to `career_profiles`. `interview_data` keeps the
  original turns, achievements/leadership/volunteering extras and the list of missing information,
  while normalised details land in the existing profile columns.
- The engine never invents metrics or responsibilities: it only copies what the person wrote, and
  anything it could not confidently split out is left blank and reported as missing.

## How resume generation works

- Opening a resume builds a first draft from the structured career profile when
  `resumes.content` is still empty: contact details, summary, education, experience, projects,
  skills, achievements, certifications, leadership and volunteering. Only sections with real data
  are included.
- The document model (`src/lib/resumeTypes.ts`, generated in `src/lib/resumeDocument.ts`) is plain
  JSON stored in the existing `resumes.content` JSONB column. Sections can be edited, hidden,
  reordered, added or removed, and entries can be added, moved or deleted.
- Writing suggestions are local copy-editing (`improveWriting`): they remove filler and first-person
  phrasing, tighten common weak wording and fix punctuation. They never add a metric, claim or
  responsibility that the person did not write.
- The live preview offers five templates: ATS-friendly traditional (Ledger), technical sidebar
  (Column), contemporary editorial (Editorial), modern minimal grid (Grid) and academic
  (Monograph).
- PDF export (`src/lib/resumePdf.ts`) writes a real PDF by hand: A4 pages, wrapped text, page
  breaks, selectable text, consistent Helvetica/Times typography and URI link annotations. The
  browser downloads the file directly.

## How portfolio publishing works

- `/dashboard/portfolio` creates a portfolio from the existing career profile. The first draft
  includes a public-safe snapshot of the profile and a section list; nothing has to be re-entered.
- `/dashboard/portfolio/:id/edit` customises the site: three themes with different layouts and
  typography (editorial light, minimal dark, contemporary neutral), typography pairing, an
  accessible accent colour (4.5:1 minimum against the theme background), profile image, headline,
  about copy, contact visibility, section order/enabled state and featured projects.
- `/p/:slug` is the public route. SEO title, description, Open Graph/Twitter tags and canonical URL
  are set from the published portfolio. The static `public/sitemap.xml` covers the core pages;
  published portfolio URLs are user-generated and would need deployment-time sitemap generation.
- Privacy is enforced by data shape, not only by the renderer. The public surface is the
  `public_portfolios` definer view, which exposes only published rows and the sanitised
  `public_config` column. Hidden contact fields and disabled-section content are stripped before
  saving; anonymous visitors never read the base `portfolios` table or the career profile.
- Publishing is gated in Postgres: `portfolios_enforce_entitlement` checks
  `portfolio_entitlements` (active status and optional period end) whenever a portfolio becomes
  published. The browser can read its own entitlement for display, but cannot grant it. Only a
  billing webhook/service role can write entitlements.
- No payment provider is configured in this repository yet. The gate, entitlement model and UI
  states are implemented; checkout should be added when provider credentials are available.

## How payments work

- `/dashboard/premium` shows the free vs Premium split, the current entitlement, a Razorpay
  checkout button, cancellation-at-period-end and payment history.
- `razorpay-create-order` (Supabase Edge Function) authenticates the Supabase user, creates a
  Razorpay order with server-side prices and records it in `payment_orders`.
- `razorpay-verify-payment` recomputes the Razorpay signature with the key secret, then fetches the
  payment from Razorpay and checks its order, captured status, amount and currency before
  completing the order. The order completion and entitlement grant run in one Postgres transaction.
- `razorpay-webhook` verifies the raw-body webhook signature, records events idempotently, and
  handles captured/failed payments plus subscription lifecycle events (activation, renewal,
  cancellation, halt, pause, resume, expiry).
- `razorpay-cancel` asks Razorpay to cancel a subscription at cycle end when one exists, then marks
  `cancel_at_period_end` on the entitlement. Access continues until `current_period_end`.
- The browser can only read its own entitlement and payment history. It cannot write entitlement
  rows or billing events; the Postgres publishing trigger remains the final authority.

## Known limitations

- Razorpay is integrated in code, but this deployment has no Razorpay credentials yet, so checkout,
  signature verification against the live API and webhooks have not been exercised against a real
  Razorpay account. Add the Edge Function secrets before relying on payments.
- GitHub import uses the unauthenticated public API (no OAuth app is configured), so it is subject
  to GitHub's hourly rate limit; the UI explains this and points to manual entry.
- LinkedIn OAuth is not configured; LinkedIn import supports the profile PDF and the data export
  ZIP only. PDF layout parsing is best-effort and always requires review.
- Status badges support `draft`, `in_progress` and `ready`, but nothing in the UI changes status
  yet.
- Google sign-in was verified up to the redirect to Google (correct client, callback and
  `select_account`) and the callback/error handling was verified separately; completing a real
  Google consent screen needs a manual click in a browser signed in to a Google account.
- Password recovery was verified end-to-end with a real recovery session (token in the URL) and
  the reset email request itself succeeded against the project's built-in mailer. As with any
  email flow, actual inbox delivery should be checked manually; GoTrue rejects reserved domains
  such as `example.com` for recovery emails, and the UI now reports that clearly.
- The built-in Supabase email sender is rate-limited (the project is set to 2 emails per hour);
  configure custom SMTP for production.
- Production redirect URLs must be added to the Supabase Auth allow list before deploying; the
  local configuration only lists `localhost:5173` and `127.0.0.1:5173`.
- No account deletion, email change or MFA UI yet.
- No prices, checkout or subscriptions. The pricing section is a preview; both plan CTAs lead to
  `/get-started`, which now opens sign-up (or the dashboard when signed in).
- Privacy policy, terms and contact channels are still placeholders; the footer contact handles
  are placeholders (`hello@[your-domain]`, pending social links).
- No real branding, logo, Open Graph image or analytics.
- The production build is still large: the main bundle is roughly 790 kB (about 224 kB gzipped),
  mostly Supabase and React, plus a separate on-demand chunk for the LinkedIn PDF reader. Vite
  prints a chunk-size warning. Further route-level code splitting is a reasonable follow-up if
  initial load becomes a concern.
- The router uses `BrowserRouter`, so production hosting must rewrite unknown paths to
  `index.html` (standard SPA fallback).

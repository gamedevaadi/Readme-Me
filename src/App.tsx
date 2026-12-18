import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { GetStartedRedirect, GuestOnly, RequireAuth } from './auth/guards';
import { AppLayout } from './components/layout/AppLayout';
import { SiteLayout } from './components/layout/SiteLayout';
import { FullPageLoader } from './components/ui/FullPageLoader';

const DashboardPage = lazy(() =>
  import('./pages/app/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
const GithubImportPage = lazy(() =>
  import('./pages/app/GithubImportPage').then((module) => ({ default: module.GithubImportPage })),
);
const InterviewPage = lazy(() =>
  import('./pages/app/InterviewPage').then((module) => ({ default: module.InterviewPage })),
);
const LinkedinImportPage = lazy(() =>
  import('./pages/app/LinkedinImportPage').then((module) => ({ default: module.LinkedinImportPage })),
);
const ManualProfilePage = lazy(() =>
  import('./pages/app/ManualProfilePage').then((module) => ({ default: module.ManualProfilePage })),
);
const PortfolioEditorPage = lazy(() =>
  import('./pages/app/PortfolioEditorPage').then((module) => ({
    default: module.PortfolioEditorPage,
  })),
);
const PortfolioStudioPage = lazy(() =>
  import('./pages/app/PortfolioStudioPage').then((module) => ({
    default: module.PortfolioStudioPage,
  })),
);
const PremiumPage = lazy(() =>
  import('./pages/app/PremiumPage').then((module) => ({ default: module.PremiumPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/app/ProfilePage').then((module) => ({ default: module.ProfilePage })),
);
const ResumeEditorPage = lazy(() =>
  import('./pages/app/ResumeEditorPage').then((module) => ({ default: module.ResumeEditorPage })),
);
const AuthCallbackPage = lazy(() =>
  import('./pages/auth/AuthCallbackPage').then((module) => ({ default: module.AuthCallbackPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((module) => ({ default: module.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/auth/ResetPasswordPage').then((module) => ({ default: module.ResetPasswordPage })),
);
const SignInPage = lazy(() =>
  import('./pages/auth/SignInPage').then((module) => ({ default: module.SignInPage })),
);
const SignUpPage = lazy(() =>
  import('./pages/auth/SignUpPage').then((module) => ({ default: module.SignUpPage })),
);
const InfoPage = lazy(() =>
  import('./pages/InfoPage').then((module) => ({ default: module.InfoPage })),
);
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })),
);
const PublicPortfolioPage = lazy(() =>
  import('./pages/public/PublicPortfolioPage').then((module) => ({
    default: module.PublicPortfolioPage,
  })),
);

/**
 * Handles scrolling for both plain route changes and in-page section links
 * (`/#product`, `/#templates`, …) so navigation works from every page.
 */
function ScrollToHash() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    let cancelled = false;
    let frame = 0;

    const scroll = () => {
      if (cancelled) return;

      if (!hash) {
        window.scrollTo(0, 0);
        return;
      }

      const id = decodeURIComponent(hash.slice(1));
      frame = window.requestAnimationFrame(() => {
        if (cancelled) return;

        const target = document.getElementById(id);
        if (!target) {
          window.scrollTo(0, 0);
          return;
        }

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      });
    };

    // Web fonts can arrive after first paint and change section offsets, so
    // wait for them before resolving a hash on a freshly loaded page.
    if (document.fonts.status === 'loaded') {
      scroll();
    } else {
      void document.fonts.ready.then(scroll);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [pathname, hash, key]);

  return null;
}

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Suspense fallback={<FullPageLoader label="Loading page" />}>
        <Routes>
        {/* Auth pages: minimal split layout. Signed-in visitors go to the workspace. */}
        <Route element={<GuestOnly />}>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Signed-in workspace. RequireAuth redirects signed-out visitors to sign-in. */}
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="resumes/:resumeId/edit" element={<ResumeEditorPage />} />
            <Route path="portfolio" element={<PortfolioStudioPage />} />
            <Route path="portfolio/:portfolioId/edit" element={<PortfolioEditorPage />} />
            <Route path="premium" element={<PremiumPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/interview" element={<InterviewPage />} />
            <Route path="profile/import/github" element={<GithubImportPage />} />
            <Route path="profile/import/linkedin" element={<LinkedinImportPage />} />
            <Route path="profile/import/manual" element={<ManualProfilePage />} />
          </Route>
        </Route>

        {/* Public portfolio websites are standalone, without the marketing chrome. */}
        <Route path="/p/:slug" element={<PublicPortfolioPage />} />

        {/* Public marketing site. */}
        <Route element={<SiteLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="/get-started" element={<GetStartedRedirect />} />
          <Route path="/privacy" element={<InfoPage kind="privacy" />} />
          <Route path="/terms" element={<InfoPage kind="terms" />} />
          <Route path="/contact" element={<InfoPage kind="contact" />} />
          <Route path="*" element={<InfoPage kind="not-found" />} />
        </Route>
        </Routes>
      </Suspense>
    </>
  );
}

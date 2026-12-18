import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { GetStartedRedirect, GuestOnly, RequireAuth } from './auth/guards';
import { AppLayout } from './components/layout/AppLayout';
import { SiteLayout } from './components/layout/SiteLayout';
import { DashboardPage } from './pages/app/DashboardPage';
import { GithubImportPage } from './pages/app/GithubImportPage';
import { InterviewPage } from './pages/app/InterviewPage';
import { LinkedinImportPage } from './pages/app/LinkedinImportPage';
import { ManualProfilePage } from './pages/app/ManualProfilePage';
import { PortfolioEditorPage } from './pages/app/PortfolioEditorPage';
import { PortfolioStudioPage } from './pages/app/PortfolioStudioPage';
import { PremiumPage } from './pages/app/PremiumPage';
import { ProfilePage } from './pages/app/ProfilePage';
import { ResumeEditorPage } from './pages/app/ResumeEditorPage';
import { AuthCallbackPage } from './pages/auth/AuthCallbackPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { SignInPage } from './pages/auth/SignInPage';
import { SignUpPage } from './pages/auth/SignUpPage';
import { InfoPage } from './pages/InfoPage';
import { LandingPage } from './pages/LandingPage';
import { PublicPortfolioPage } from './pages/public/PublicPortfolioPage';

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
    </>
  );
}

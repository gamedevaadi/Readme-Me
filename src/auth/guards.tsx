import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullPageLoader } from '../components/ui/FullPageLoader';
import { safeRedirect } from '../lib/redirect';
import { useAuth } from './auth-context';

interface AuthLocationState {
  from?: string;
}

/**
 * Route guard for the application shell. Signed-out visitors are sent to the
 * sign-in page with their destination remembered; the session check runs
 * first so a page refresh does not bounce an authenticated user out.
 */
export function RequireAuth() {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <FullPageLoader label="Checking your session" />;
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/sign-in" replace state={{ from } satisfies AuthLocationState} />;
  }

  return <Outlet />;
}

/**
 * Route guard for sign-in / sign-up / forgot-password. Authenticated users are
 * sent on to the dashboard (or wherever they were originally heading).
 */
/**
 * `/get-started` is the marketing call-to-action from the landing page. Signed
 * out it opens account creation; signed in it opens the workspace.
 */
export function GetStartedRedirect() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <FullPageLoader label="Checking your session" />;
  }

  return <Navigate to={user ? '/dashboard' : '/sign-up'} replace />;
}

export function GuestOnly() {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const state = location.state as AuthLocationState | null;

  if (initializing) {
    return <FullPageLoader label="Checking your session" />;
  }

  if (user) {
    return <Navigate to={safeRedirect(state?.from) ?? '/dashboard'} replace />;
  }

  return <Outlet />;
}

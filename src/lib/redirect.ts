const AUTH_NEXT_KEY = 'auth:next';

/**
 * Only allow same-origin, in-app paths as post-login destinations. Auth pages
 * and the OAuth callback are rejected so a redirect can never loop.
 */
export function safeRedirect(path: unknown): string | null {
  if (typeof path !== 'string' || path.length === 0) return null;
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;

  const blocked = ['/sign-in', '/sign-up', '/forgot-password', '/reset-password', '/auth/'];
  if (blocked.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`))) {
    return null;
  }

  return path;
}

/** Remembers where an OAuth user wanted to go while they are away at Google. */
export function rememberAuthNext(path: string | null | undefined): void {
  try {
    const safe = safeRedirect(path);
    if (safe) {
      sessionStorage.setItem(AUTH_NEXT_KEY, safe);
    } else {
      sessionStorage.removeItem(AUTH_NEXT_KEY);
    }
  } catch {
    // sessionStorage can be unavailable in locked-down browsers; the default
    // destination (the dashboard) still works.
  }
}

export function readAuthNext(): string | null {
  try {
    return safeRedirect(sessionStorage.getItem(AUTH_NEXT_KEY));
  } catch {
    return null;
  }
}

export function clearAuthNext(): void {
  try {
    sessionStorage.removeItem(AUTH_NEXT_KEY);
  } catch {
    // Ignore storage failures.
  }
}

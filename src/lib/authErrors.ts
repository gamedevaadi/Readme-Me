import type { AuthError } from '@supabase/supabase-js';

/**
 * Turns Supabase auth errors into plain, helpful sentences. Screens never show
 * raw provider messages; anything unrecognised falls back to `fallback`.
 */
export function describeAuthError(error: unknown, fallback: string): string {
  const candidate = (error ?? {}) as Partial<AuthError> & { name?: string };
  const code = (candidate.code ?? '').toLowerCase();
  const message = (candidate.message ?? '').toLowerCase();
  const status = candidate.status;

  if (
    candidate.name === 'AuthRetryableFetchError' ||
    /failed to fetch|networkerror|load failed|network request failed/.test(message)
  ) {
    return "We couldn't reach the server. Check your connection and try again.";
  }

  if (status === 429 || code.startsWith('over_')) {
    return 'Too many attempts in a short time. Please wait a few minutes and try again.';
  }

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return "That email and password don't match an account. Check them and try again.";
  }

  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return "This email hasn't been confirmed yet. Open the confirmation link we sent you, then sign in.";
  }

  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    message.includes('already registered') ||
    message.includes('already been registered')
  ) {
    return 'An account with this email already exists. Sign in instead.';
  }

  if (code === 'weak_password' || message.includes('password should be') || message.includes('password is too short')) {
    return 'Choose a stronger password — at least 8 characters, with a mix of letters and numbers.';
  }

  if (code === 'same_password' || message.includes('should be different from the old password')) {
    return 'Your new password needs to be different from your current one.';
  }

  if (
    code === 'otp_expired' ||
    code === 'flow_state_expired' ||
    code === 'flow_state_not_found' ||
    code === 'bad_code_verifier' ||
    message.includes('expired') ||
    message.includes('invalid token')
  ) {
    return 'That link has expired or was already used. Request a new one and try again.';
  }

  if (code === 'email_address_invalid') {
    return "That email address can't receive mail. Check it's spelled correctly and try again.";
  }

  if (code === 'signup_disabled' || code === 'email_provider_disabled') {
    return 'Email sign-ups are paused right now. Please try again later.';
  }

  if (code === 'provider_disabled' || message.includes('provider is not enabled')) {
    return "That sign-in method isn't available right now.";
  }

  return fallback;
}

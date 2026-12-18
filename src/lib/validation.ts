const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72;

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Enter your email address.';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address, like name@example.com.';
  }
  return null;
}

/** Only checks that something was typed; used on sign-in for existing accounts. */
export function validateRequiredPassword(value: string): string | null {
  if (!value) return 'Enter your password.';
  return null;
}

/** Strength rules for new passwords, matching the messages in `authErrors`. */
export function validateNewPassword(value: string): string | null {
  if (!value) return 'Choose a password.';
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return `Use no more than ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Include at least one letter and one number.';
  }
  return null;
}

export function validateFullName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Enter your name so we know what to call you.';
  if (name.length > 80) return 'Keep your name under 80 characters.';
  return null;
}

/** Rules for the resume "title" and "target role" fields (mirrors the DB checks). */
export const RESUME_TITLE_MAX = 120;
export const RESUME_ROLE_MAX = 120;

export function validateResumeTitle(value: string): string | null {
  const title = value.trim();
  if (!title) return 'Give this resume a title.';
  if (title.length > RESUME_TITLE_MAX) {
    return `Keep the title to ${RESUME_TITLE_MAX} characters or fewer.`;
  }
  return null;
}

export function validateTargetRole(value: string): string | null {
  if (value.trim().length > RESUME_ROLE_MAX) {
    return `Keep the target role to ${RESUME_ROLE_MAX} characters or fewer.`;
  }
  return null;
}

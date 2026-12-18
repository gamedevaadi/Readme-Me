import type { User } from '@supabase/supabase-js';

function text(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/**
 * Best available name for the account: the full name captured at sign-up, or
 * the name Google shares with us, or the email's local part as a last resort.
 */
export function getDisplayName(user: User | null): string {
  if (!user) return '';
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const explicit = text(meta.full_name) || text(meta.name);
  if (explicit) return explicit;

  const local = (user.email ?? '').split('@')[0] ?? '';
  return local.replace(/[._-]+/g, ' ').trim();
}

/** First name for greetings. Empty when the user never gave us a name. */
export function getFirstName(user: User | null): string {
  if (!user) return '';
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const explicit = text(meta.full_name) || text(meta.name);
  return explicit.split(' ')[0] ?? '';
}

export function getInitials(user: User | null): string {
  if (!user) return '';
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const explicit = text(meta.full_name) || text(meta.name);
  if (explicit) {
    const parts = explicit.split(' ').filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
    return (first + last).toUpperCase() || '?';
  }
  return (user.email ?? '?').slice(0, 1).toUpperCase();
}

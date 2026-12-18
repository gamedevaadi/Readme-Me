import type { ResumeStatus } from '../lib/database.types';

export interface StatusMeta {
  id: ResumeStatus;
  label: string;
  description: string;
}

/** Resume lifecycle states. Only `draft` is produced today; the builder will advance it. */
export const RESUME_STATUSES: Record<ResumeStatus, StatusMeta> = {
  draft: {
    id: 'draft',
    label: 'Draft',
    description: 'Saved to your account. Add sections in the editor to build the resume.',
  },
  in_progress: {
    id: 'in_progress',
    label: 'In progress',
    description: 'Some sections have been added, but the resume is not finished yet.',
  },
  ready: {
    id: 'ready',
    label: 'Ready',
    description: 'Complete and ready to export.',
  },
};

export function getStatusMeta(status: string): StatusMeta {
  return RESUME_STATUSES[status as ResumeStatus] ?? RESUME_STATUSES.draft;
}

const DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** Formats an ISO timestamp as "18 Dec 2026"; falls back to a dash if unreadable. */
export function formatResumeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return DATE_FORMATTER.format(date);
}

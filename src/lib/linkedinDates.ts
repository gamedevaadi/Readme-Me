import type { CareerProfile } from './profileTypes';

/** Shared result shape for both LinkedIn readers (PDF and data export). */
export interface LinkedInExtraction {
  /** Editable, not-yet-confirmed draft. */
  draft: CareerProfile;
  warnings: string[];
  /** One line describing what was read, e.g. "2 roles, 1 qualification". */
  summary: string;
}

const MONTHS: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

/**
 * Parses a LinkedIn-style date ("Jan 2022", "September 2021", "2020",
 * "2020-03", "2020-03-14") into `YYYY-MM` or `YYYY`. Returns '' when the text
 * isn't a date, so callers never invent one.
 */
export function parseLinkedInDate(raw: string): string {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (!text) return '';

  let match = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(text);
  if (match) {
    const month = Number(match[2]);
    return month >= 1 && month <= 12 ? `${match[1]}-${match[2]}` : '';
  }

  match = /^([A-Za-z]+)\.?\s+(\d{4})$/.exec(text);
  if (match) {
    const month = MONTHS[match[1].toLowerCase()];
    return month ? `${match[2]}-${month}` : '';
  }

  match = /^(\d{4})$/.exec(text);
  return match ? match[1] : '';
}

export interface DateRange {
  startDate: string;
  endDate: string;
  current: boolean;
}

const RANGE_SEPARATOR = /\s+(?:-|–|—|−|to)\s+/i;

/**
 * Parses a date-range line such as "Jan 2022 - Present · 3 yrs 2 mos" or
 * "2019 – Jun 2021". Returns null when either side cannot be understood.
 */
export function parseLinkedInDateRange(line: string): DateRange | null {
  const cleaned = line
    .split(/[·•|]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  const match = RANGE_SEPARATOR.exec(cleaned);
  if (!match) return null;
  const startRaw = cleaned.slice(0, match.index).trim();
  const endRaw = cleaned.slice(match.index + match[0].length).trim();
  if (!startRaw || !endRaw) return null;

  const startDate = parseLinkedInDate(startRaw);
  if (!startDate) return null;

  if (/^(present|current|now)$/i.test(endRaw)) {
    return { startDate, endDate: '', current: true };
  }

  const endDate = parseLinkedInDate(endRaw);
  if (!endDate) return null;
  return { startDate, endDate, current: false };
}

/** "Issued Jan 2024" / "Issued Jan 2024 · Credential ID …" → "2024-01". */
export function parseIssuedDate(line: string): string {
  const withoutPrefix = line.replace(/^issued\s+/i, '').split(/[·•|]/)[0].trim();
  return parseLinkedInDate(withoutPrefix);
}

export function looksLikeDateRange(line: string): boolean {
  return parseLinkedInDateRange(line) !== null;
}

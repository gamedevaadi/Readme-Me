import {
  parseIssuedDate,
  parseLinkedInDateRange,
  type DateRange,
  type LinkedInExtraction,
} from './linkedinDates';
import {
  emptyProfile,
  newProfileItemId,
  type BasicFieldKey,
  type ProfileSource,
} from './profileTypes';
import { sanitizeLinkedinUrl } from './profileValidation';

const SOURCE: ProfileSource = 'linkedin_pdf';

/** A text item as extracted from a PDF page, in PDF points. */
export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfPageText {
  width: number;
  height: number;
  items: PdfTextItem[];
}

export class LinkedInPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LinkedInPdfError';
  }
}

interface Line {
  text: string;
  height: number;
}

type SectionKey =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'certifications'
  | 'ignore';

const HEADINGS: Record<string, SectionKey | 'summary'> = {
  'top skills': 'skills',
  skills: 'skills',
  summary: 'summary',
  about: 'summary',
  experience: 'experience',
  'work experience': 'experience',
  education: 'education',
  certifications: 'certifications',
  'licenses & certifications': 'certifications',
  'licenses and certifications': 'certifications',
  languages: 'ignore',
  'honors & awards': 'ignore',
  'honors and awards': 'ignore',
  publications: 'ignore',
  projects: 'ignore',
  'volunteer experience': 'ignore',
  organizations: 'ignore',
  recommendations: 'ignore',
  courses: 'ignore',
  interests: 'ignore',
  causes: 'ignore',
};

function normalizeSpace(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function isNoiseLine(text: string): boolean {
  return (
    /^page \d+ of \d+$/i.test(text) ||
    /^https?:\/\/(www\.)?linkedin\.com\/in\/[^/]+\/?$/i.test(text)
  );
}

/** Groups positioned text items into visual lines within one column. */
function buildColumnLines(items: PdfTextItem[]): Line[] {
  const clean = items
    .map((item) => ({ ...item, str: normalizeSpace(item.str) }))
    .filter((item) => item.str.length > 0);
  if (clean.length === 0) return [];

  clean.sort((a, b) => b.y - a.y || a.x - b.x);
  const clusters: PdfTextItem[][] = [];
  for (const item of clean) {
    const current = clusters[clusters.length - 1];
    if (current && Math.abs(current[0].y - item.y) <= Math.max(2.4, item.height * 0.32)) {
      current.push(item);
    } else {
      clusters.push([item]);
    }
  }

  const lines: Line[] = [];
  for (const cluster of clusters) {
    cluster.sort((a, b) => a.x - b.x);
    let text = '';
    let previousEnd: number | null = null;
    let maxHeight = 0;
    for (const item of cluster) {
      maxHeight = Math.max(maxHeight, item.height);
      if (previousEnd !== null) {
        const gap = item.x - previousEnd;
        const needsSpace = gap > Math.max(1.2, item.height * 0.16);
        if (needsSpace && text && !text.endsWith(' ') && !/^[,.;:!?)]/.test(item.str)) {
          text += ' ';
        }
      }
      text += item.str;
      previousEnd = item.x + item.width;
    }
    const normalized = normalizeSpace(text);
    if (normalized && !isNoiseLine(normalized)) {
      lines.push({ text: normalized, height: maxHeight });
    }
  }
  return lines;
}

function headingKey(text: string): SectionKey | null {
  const key = text
    .toLowerCase()
    .replace(/[:.]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return HEADINGS[key] ?? null;
}

interface ColumnSections {
  header: Line[];
  sections: Partial<Record<SectionKey, Line[]>>;
}

function splitColumn(lines: Line[]): ColumnSections {
  const result: ColumnSections = { header: [], sections: {} };
  let current: SectionKey | 'header' = 'header';
  for (const line of lines) {
    const heading = headingKey(line.text);
    if (heading) {
      current = heading;
      if (!result.sections[heading]) result.sections[heading] = [];
      continue;
    }
    if (current === 'header') {
      result.header.push(line);
    } else {
      result.sections[current]?.push(line);
    }
  }
  return result;
}

function isContactLike(text: string): boolean {
  return (
    /^contact$/i.test(text) ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ||
    /^\+?[\d\s().-]{7,}$/.test(text) ||
    /linkedin\.com\//i.test(text) ||
    /^https?:\/\//i.test(text)
  );
}

function extractLinkedinUrl(allLines: string[]): string {
  for (const line of allLines) {
    const match = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+\/?/i.exec(line);
    if (match) {
      const candidate = match[0].startsWith('http') ? match[0] : `https://${match[0]}`;
      const url = sanitizeLinkedinUrl(candidate);
      if (url) return url;
    }
  }
  return '';
}

function parseProfileHeader(mainHeader: Line[], sideHeader: Line[]): {
  name: string;
  headline: string;
  location: string;
} {
  const header: Line[] = [];
  for (const line of mainHeader) {
    if (/^contact$/i.test(line.text)) break;
    if (isContactLike(line.text)) continue;
    header.push(line);
  }
  // Some exports have no main-column header; in that case the sidebar holds
  // the name, headline and location before "Contact".
  const fallback = sideHeader.filter((line) => !isContactLike(line.text));
  const source = header.length > 0 ? header : fallback;

  const texts = source.map((line) => line.text);
  const name = texts[0] ?? '';
  const headline = texts[1] && !isContactLike(texts[1]) ? texts[1] : '';
  const location = texts[2] && !isContactLike(texts[2]) ? texts[2] : '';
  return { name, headline, location };
}

interface RawEntry {
  header: Line[];
  dates: DateRange;
  body: Line[];
}

/**
 * Splits a section into entries anchored on date-range lines. Lines after a
 * date belong to that entry, except the last one or two lines before the next
 * date, which are the next entry's title and company (or school and degree).
 */
function splitByDateRanges(lines: Line[]): RawEntry[] {
  const entries: RawEntry[] = [];
  let pending: Line[] = [];

  for (const line of lines) {
    const dates = parseLinkedInDateRange(line.text);
    if (!dates) {
      pending.push(line);
      continue;
    }

    if (entries.length > 0) {
      const previous = entries[entries.length - 1];
      const headerCount = Math.min(2, pending.length);
      const bodyLines = pending.slice(0, pending.length - headerCount);
      const headerLines = pending.slice(pending.length - headerCount);
      previous.body.push(...bodyLines);
      entries.push({ header: headerLines, dates, body: [] });
    } else {
      entries.push({ header: pending.slice(), dates, body: [] });
    }
    pending = [];
  }

  if (entries.length > 0) {
    entries[entries.length - 1].body.push(...pending);
  }
  return entries;
}

/** Title is usually set larger than the company; fall back to reading order. */
function splitTitleAndCompany(header: Line[]): { title: string; company: string } {
  if (header.length === 0) return { title: '', company: '' };
  if (header.length === 1) return { title: header[0].text, company: '' };
  const first = header[0];
  const second = header[1];
  const useFirstAsTitle = first.height + 0.6 >= second.height;
  const extra = header.slice(2).map((line) => line.text).join(' ');
  return useFirstAsTitle
    ? { title: first.text, company: [second.text, extra].filter(Boolean).join(' ') }
    : { title: [second.text, extra].filter(Boolean).join(' '), company: first.text };
}

function looksLikeLocation(text: string): boolean {
  return (
    text.length <= 80 &&
    text.split(' ').length <= 10 &&
    !/[.!?]$/.test(text) &&
    !/^[-•*]/.test(text) &&
    (/[,[\]]/.test(text) || /area|region|remote|united|province|state|country/i.test(text))
  );
}

function joinBody(lines: Line[]): { location: string; description: string } {
  if (lines.length === 0) return { location: '', description: '' };
  let rest = lines;
  let location = '';
  if (lines.length >= 2 && looksLikeLocation(lines[0].text)) {
    location = lines[0].text;
    rest = lines.slice(1);
  }
  return {
    location,
    description: rest
      .map((line) => line.text.replace(/^[•●▪]\s*/, '• '))
      .join('\n')
      .trim(),
  };
}

interface CertificationEntry {
  header: Line[];
  issueDate: string;
}

/** Certifications are anchored on "Issued …" lines; the header has name + issuer. */
function splitCertifications(lines: Line[]): CertificationEntry[] {
  const entries: CertificationEntry[] = [];
  let pending: Line[] = [];

  for (const line of lines) {
    if (!/^issued\s+/i.test(line.text)) {
      pending.push(line);
      continue;
    }
    const issueDate = parseIssuedDate(line.text);
    // Anything before this "Issued" line since the previous one ends with the
    // next certification's name and issuer (credential IDs etc. are skipped).
    entries.push({ header: pending.slice(Math.max(0, pending.length - 2)), issueDate });
    pending = [];
  }
  return entries;
}

function dedupeSkills(lines: Line[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of lines) {
    const text = line.text.trim();
    if (!text || /^(all|show all)$/i.test(text)) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(text);
  }
  return result;
}

/**
 * Turns reconstructed PDF text into an editable draft. This is intentionally
 * conservative: anything it cannot read confidently is left blank for the
 * person to fill in during review rather than guessed.
 */
export function parseLinkedInPdfPages(pages: PdfPageText[]): LinkedInExtraction {
  if (pages.length === 0) {
    throw new LinkedInPdfError('That PDF has no pages.');
  }

  const allLines: string[] = [];
  const mainLines: Line[] = [];
  const sideLines: Line[] = [];

  for (const page of pages) {
    const width = page.width > 0 ? page.width : 595;
    const mainItems: PdfTextItem[] = [];
    const sideItems: PdfTextItem[] = [];
    for (const item of page.items) {
      if (!normalizeSpace(item.str)) continue;
      (item.x >= width * 0.6 ? sideItems : mainItems).push(item);
    }
    const main = buildColumnLines(mainItems);
    const side = buildColumnLines(sideItems);
    mainLines.push(...main);
    sideLines.push(...side);
    for (const line of [...main, ...side]) allLines.push(line.text);
  }

  const hasSelectableText = allLines.some((line) => /[A-Za-z0-9]/.test(line));
  if (!hasSelectableText) {
    throw new LinkedInPdfError(
      "That PDF doesn't contain selectable text — it may be a scan or image. Export your profile again from LinkedIn (More → Save to PDF), or enter your details manually.",
    );
  }

  const main = splitColumn(mainLines);
  const side = splitColumn(sideLines);

  // Sidebar sections fill gaps; the main column wins if both have a section.
  const section = (key: SectionKey): Line[] => [
    ...(main.sections[key] ?? []),
    ...(side.sections[key] ?? []),
  ];

  const summaryLines = section('summary');
  const experienceLines = section('experience');
  const educationLines = section('education');
  const skillLines = section('skills');
  const certificationLines = section('certifications');

  const recognized =
    summaryLines.length + experienceLines.length + educationLines.length + skillLines.length + certificationLines.length;
  if (recognized === 0) {
    throw new LinkedInPdfError(
      "We couldn't find LinkedIn profile sections in that PDF. In LinkedIn, open your profile → More → Save to PDF, then upload that file — or enter your details manually.",
    );
  }

  const { name, headline, location } = parseProfileHeader(main.header, side.header);
  const linkedinUrl = extractLinkedinUrl(allLines);
  const draft = emptyProfile();
  const warnings: string[] = [];
  const importedFields = new Set<BasicFieldKey>();

  const setBasic = (key: BasicFieldKey, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    draft.basics[key] = trimmed;
    importedFields.add(key);
  };

  setBasic('fullName', name);
  setBasic('headline', headline);
  setBasic('location', location);
  setBasic('linkedinUrl', linkedinUrl);
  if (summaryLines.length) setBasic('bio', summaryLines.map((line) => line.text).join('\n').trim());
  if (!name) warnings.push("We couldn't read a name from the top of that PDF. Add it below before saving.");

  let unmatchedRoles = 0;
  if (experienceLines.length > 0) {
    const entries = splitByDateRanges(experienceLines);
    if (entries.length === 0) unmatchedRoles = experienceLines.length;
    for (const entry of entries) {
      const { title, company } = splitTitleAndCompany(entry.header);
      const { location: roleLocation, description } = joinBody(entry.body);
      draft.experience.push({
        id: newProfileItemId(),
        title,
        company,
        location: roleLocation,
        startDate: entry.dates.startDate,
        endDate: entry.dates.endDate,
        current: entry.dates.current,
        description,
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  let unmatchedEducation = 0;
  if (educationLines.length > 0) {
    const entries = splitByDateRanges(educationLines);
    if (entries.length === 0) unmatchedEducation = educationLines.length;
    for (const entry of entries) {
      const school = entry.header[0]?.text ?? '';
      const degree = entry.header
        .slice(1)
        .map((line) => line.text)
        .join(', ');
      draft.education.push({
        id: newProfileItemId(),
        school,
        degree,
        startDate: entry.dates.startDate,
        endDate: entry.dates.endDate,
        description: entry.body.map((line) => line.text).join('\n').trim(),
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  for (const skill of dedupeSkills(skillLines)) {
    draft.skills.push({ id: newProfileItemId(), name: skill, source: SOURCE, confirmed: false });
  }

  let unmatchedCertifications = 0;
  if (certificationLines.length > 0) {
    const entries = splitCertifications(certificationLines);
    if (entries.length === 0) unmatchedCertifications = certificationLines.length;
    for (const entry of entries) {
      const certName = entry.header[0]?.text ?? '';
      if (!certName) continue;
      draft.certifications.push({
        id: newProfileItemId(),
        name: certName,
        authority: entry.header[1]?.text ?? '',
        issueDate: entry.issueDate,
        url: '',
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  for (const field of importedFields) {
    draft.fieldSources[field] = { source: SOURCE, confirmed: false };
  }

  const hasData =
    importedFields.size > 0 ||
    draft.experience.length + draft.education.length + draft.skills.length + draft.certifications.length > 0;
  if (!hasData) {
    throw new LinkedInPdfError(
      "We opened that PDF but couldn't read any profile details from it. Export your profile again from LinkedIn (More → Save to PDF), or enter your details manually.",
    );
  }

  if (unmatchedRoles) {
    warnings.push(
      "Your experience section didn't have dates we could match to roles, so those lines were skipped. You can add roles manually after saving.",
    );
  }
  if (unmatchedEducation) {
    warnings.push(
      "Your education section didn't have dates we could match to a school, so those lines were skipped. You can add education manually after saving.",
    );
  }
  if (unmatchedCertifications) {
    warnings.push(
      "Your certifications section didn't include issue dates, so we didn't guess which line was which. You can add certifications manually after saving.",
    );
  }
  if (skillLines.length === 0 && certificationLines.length === 0) {
    warnings.push('We didn’t find skills or certifications in this PDF. Add anything missing after saving.');
  }
  if (experienceLines.length > 1) {
    warnings.push('PDF layouts vary — check that each job title and company landed in the right fields.');
  }

  const parts: string[] = [];
  if (importedFields.size) parts.push('profile details');
  if (draft.experience.length) parts.push(`${draft.experience.length} ${draft.experience.length === 1 ? 'role' : 'roles'}`);
  if (draft.education.length) {
    parts.push(`${draft.education.length} ${draft.education.length === 1 ? 'qualification' : 'qualifications'}`);
  }
  if (draft.skills.length) parts.push(`${draft.skills.length} ${draft.skills.length === 1 ? 'skill' : 'skills'}`);
  if (draft.certifications.length) {
    parts.push(`${draft.certifications.length} ${draft.certifications.length === 1 ? 'certification' : 'certifications'}`);
  }

  return {
    draft,
    warnings,
    summary: `Read ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}: ${parts.join(', ')}.`,
  };
}

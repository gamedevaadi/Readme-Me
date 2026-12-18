import { strFromU8, unzipSync } from 'fflate';
import { parseLinkedInDate, type LinkedInExtraction } from './linkedinDates';
import {
  emptyProfile,
  newProfileItemId,
  type BasicFieldKey,
  type ProfileSource,
} from './profileTypes';
import { sanitizeHttpUrl, sanitizeLinkedinUrl } from './profileValidation';

const SOURCE: ProfileSource = 'linkedin_export';
const MAX_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_CSV_BYTES = 5 * 1024 * 1024;

const FILE_NAMES = {
  profile: 'profile.csv',
  positions: 'positions.csv',
  education: 'education.csv',
  skills: 'skills.csv',
  certifications: ['certifications.csv', 'licenses & certifications.csv'],
} as const;

export class LinkedInExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LinkedInExportError';
  }
}

/* -------------------------------------------------------------------------- */
/* CSV parsing                                                                */
/* -------------------------------------------------------------------------- */

/** Small RFC-4180-style CSV parser: quoted fields, escaped quotes, newlines. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === '') {
      inQuotes = true;
    } else if (char === ',') {
      endField();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      endRow();
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

type CsvRecord = Record<string, string>;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Finds the header row (LinkedIn sometimes prepends notes) and maps every
 * following row to lower-cased column names.
 */
function parseTable(text: string, detect: (headers: string[]) => boolean): CsvRecord[] | null {
  const rows = parseCsv(text);
  const headerIndex = rows.slice(0, 12).findIndex((row) => detect(row.map(normalizeHeader)));
  if (headerIndex < 0) return null;
  const headers = rows[headerIndex].map(normalizeHeader);
  const records: CsvRecord[] = [];
  for (const row of rows.slice(headerIndex + 1)) {
    const record: CsvRecord = {};
    headers.forEach((header, index) => {
      if (header) record[header] = (row[index] ?? '').trim();
    });
    if (Object.values(record).some(Boolean)) records.push(record);
  }
  return records;
}

function pick(record: CsvRecord, ...names: string[]): string {
  for (const name of names) {
    const value = record[name];
    if (value) return value.trim();
  }
  return '';
}

function has(headers: string[], ...names: string[]): boolean {
  return names.some((name) => headers.includes(name));
}

function cleanText(value: string): string {
  return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

/* -------------------------------------------------------------------------- */
/* Mapping                                                                    */
/* -------------------------------------------------------------------------- */

function linkedinUrlFrom(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return sanitizeLinkedinUrl(value) ?? '';
  const withScheme = `https://www.linkedin.com${value.startsWith('/') ? '' : '/'}${value}`;
  return sanitizeLinkedinUrl(withScheme) ?? '';
}

function websiteFrom(raw: string): string {
  for (const candidate of raw.split(/[;,\n]/)) {
    const cleaned = candidate.replace(/^[A-Za-z ]+:\s*/, '').trim();
    if (!cleaned) continue;
    const url = sanitizeHttpUrl(cleaned);
    if (url) return url;
  }
  const embedded = /https?:\/\/[^\s;,]+/i.exec(raw);
  return embedded ? sanitizeHttpUrl(embedded[0]) ?? '' : '';
}

interface ParsedFiles {
  profile: CsvRecord[] | null;
  positions: CsvRecord[] | null;
  education: CsvRecord[] | null;
  skills: CsvRecord[] | null;
  certifications: CsvRecord[] | null;
  warnings: string[];
  found: string[];
}

function basename(path: string): string {
  return path.split(/[\\/]/).pop()?.trim().toLowerCase() ?? '';
}

function isSupportedFile(name: string): boolean {
  const base = basename(name);
  return (
    base === FILE_NAMES.profile ||
    base === FILE_NAMES.positions ||
    base === FILE_NAMES.education ||
    base === FILE_NAMES.skills ||
    (FILE_NAMES.certifications as readonly string[]).includes(base)
  );
}

/**
 * Reads the five supported CSVs from a LinkedIn "Download your data" ZIP.
 * Only those files are decompressed; everything else (messages, connections,
 * ads, …) is ignored and never read.
 */
export function readLinkedInExport(buffer: ArrayBuffer): ParsedFiles {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new LinkedInExportError(
      "That file isn't a ZIP archive. Upload the ZIP you downloaded from LinkedIn (Settings → Data privacy → Get a copy of your data).",
    );
  }
  if (bytes.length > MAX_ZIP_BYTES) {
    throw new LinkedInExportError('That ZIP is larger than 25 MB. A LinkedIn data export usually fits — check you picked the right file.');
  }

  const warnings: string[] = [];
  let skippedOversized = '';
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, {
      filter: (file) => {
        if (file.name.endsWith('/') || !isSupportedFile(file.name)) return false;
        if (file.originalSize > MAX_CSV_BYTES) {
          skippedOversized = basename(file.name);
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new LinkedInExportError(
      "We couldn't open that ZIP file. Make sure it's the LinkedIn data export you downloaded, then try again.",
    );
  }

  if (skippedOversized) {
    warnings.push(`“${skippedOversized}” was too large to read and was skipped.`);
  }

  const byName = new Map<string, Uint8Array>();
  for (const [path, data] of Object.entries(entries)) {
    if (path.endsWith('/')) continue;
    const name = basename(path);
    // Prefer files at the archive root, but accept files inside a wrapper folder.
    if (!byName.has(name)) byName.set(name, data);
  }

  const decode = (name: string) => (byName.has(name) ? strFromU8(byName.get(name)!) : null);
  const found: string[] = [];
  const parse = (
    candidates: string | readonly string[],
    detect: (headers: string[]) => boolean,
  ): CsvRecord[] | null => {
    const list = typeof candidates === 'string' ? [candidates] : candidates;
    for (const name of list) {
      const text = decode(name);
      if (text === null) continue;
      found.push(name);
      return parseTable(text, detect);
    }
    return null;
  };

  const profile = parse(FILE_NAMES.profile, (headers) =>
    has(headers, 'first name', 'last name', 'headline', 'summary'),
  );
  const positions = parse(FILE_NAMES.positions, (headers) =>
    has(headers, 'company name', 'title', 'started on'),
  );
  const education = parse(FILE_NAMES.education, (headers) =>
    has(headers, 'school name', 'degree name', 'started on'),
  );
  const skills = parse(FILE_NAMES.skills, (headers) => has(headers, 'name'));
  const certifications = parse(FILE_NAMES.certifications, (headers) =>
    has(headers, 'name', 'authority', 'license number'),
  );

  if (found.length === 0) {
    throw new LinkedInExportError(
      "That ZIP doesn't contain any of the supported LinkedIn files (Profile.csv, Positions.csv, Education.csv, Skills.csv or Certifications.csv). Download your data from LinkedIn and upload that ZIP unchanged.",
    );
  }

  return { profile, positions, education, skills, certifications, warnings, found };
}

/**
 * Turns a LinkedIn data export ZIP into an editable, not-yet-confirmed draft.
 * Only values actually present in the CSVs are filled in.
 */
export function parseLinkedInExport(buffer: ArrayBuffer): LinkedInExtraction {
  const files = readLinkedInExport(buffer);
  const draft = emptyProfile();
  const warnings = [...files.warnings];
  const importedFields = new Set<BasicFieldKey>();

  const setBasic = (key: BasicFieldKey, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    draft.basics[key] = trimmed;
    importedFields.add(key);
  };

  if (files.profile === null) {
    if (files.found.includes(FILE_NAMES.profile)) {
      warnings.push("Profile.csv was found but its columns weren't recognised, so name, headline and bio were skipped.");
    } else {
      warnings.push('Profile.csv was missing, so name, headline and bio were skipped.');
    }
  } else {
    for (const record of files.profile) {
      const first = pick(record, 'first name');
      const last = pick(record, 'last name');
      setBasic('fullName', `${first} ${last}`.trim());
      setBasic('headline', pick(record, 'headline'));
      setBasic('bio', cleanText(pick(record, 'summary')));
      setBasic('location', pick(record, 'geo location', 'location'));
      setBasic(
        'linkedinUrl',
        linkedinUrlFrom(
          pick(record, 'public profile url', 'profile url', 'linkedin url', 'vanity url', 'public profile'),
        ),
      );
      const websites = pick(record, 'websites', 'website', 'web sites');
      if (websites) setBasic('website', websiteFrom(websites));
      if (first || last || pick(record, 'headline') || pick(record, 'summary')) break;
    }
  }

  if (files.positions === null) {
    if (files.found.includes(FILE_NAMES.positions)) {
      warnings.push("Positions.csv was found but its columns weren't recognised, so experience was skipped.");
    }
  } else {
    let skippedDates = 0;
    for (const record of files.positions) {
      const title = pick(record, 'title');
      const company = pick(record, 'company name', 'company');
      if (!title && !company) continue;
      const startedRaw = pick(record, 'started on', 'start date');
      const finishedRaw = pick(record, 'finished on', 'end date');
      const startDate = parseLinkedInDate(startedRaw);
      const current = /^(present|current)$/i.test(finishedRaw) || finishedRaw === '';
      const endDate = current ? '' : parseLinkedInDate(finishedRaw);
      if ((startedRaw && !startDate) || (!current && finishedRaw && !endDate)) skippedDates += 1;
      draft.experience.push({
        id: newProfileItemId(),
        title,
        company,
        location: pick(record, 'location'),
        startDate,
        endDate,
        current,
        description: cleanText(pick(record, 'description')),
        source: SOURCE,
        confirmed: false,
      });
    }
    if (skippedDates > 0) {
      warnings.push(
        `${skippedDates} ${skippedDates === 1 ? 'role had a date' : 'roles had dates'} we couldn't read. Check those dates in the list below.`,
      );
    }
  }

  if (files.education === null) {
    if (files.found.includes(FILE_NAMES.education)) {
      warnings.push("Education.csv was found but its columns weren't recognised, so education was skipped.");
    }
  } else {
    for (const record of files.education) {
      const school = pick(record, 'school name', 'school');
      if (!school) continue;
      const notes = cleanText(pick(record, 'notes'));
      const activities = cleanText(pick(record, 'activities'));
      const description = [notes, activities].filter(Boolean).join('\n\n');
      draft.education.push({
        id: newProfileItemId(),
        school,
        degree: pick(record, 'degree name', 'degree'),
        startDate: parseLinkedInDate(pick(record, 'started on', 'start date')),
        endDate: parseLinkedInDate(pick(record, 'finished on', 'end date')),
        description,
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  if (files.skills === null) {
    if (files.found.includes(FILE_NAMES.skills)) {
      warnings.push("Skills.csv was found but its columns weren't recognised, so skills were skipped.");
    }
  } else {
    const seen = new Set<string>();
    for (const record of files.skills) {
      const name = pick(record, 'name', 'skill');
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      draft.skills.push({
        id: newProfileItemId(),
        name,
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  if (files.certifications === null) {
    // Certifications are optional in an export; only warn when the file was
    // actually present but its columns could not be recognised.
    const hadCertFile = files.found.some((name) =>
      (FILE_NAMES.certifications as readonly string[]).includes(name),
    );
    if (hadCertFile) {
      warnings.push("Your certifications file was found but its columns weren't recognised, so certifications were skipped.");
    }
  } else {
    for (const record of files.certifications) {
      const name = pick(record, 'name');
      if (!name) continue;
      draft.certifications.push({
        id: newProfileItemId(),
        name,
        authority: pick(record, 'authority'),
        issueDate: parseLinkedInDate(pick(record, 'started on', 'issue date', 'issued on')),
        url: sanitizeHttpUrl(pick(record, 'url', 'credential url')) ?? '',
        source: SOURCE,
        confirmed: false,
      });
    }
  }

  for (const field of importedFields) {
    draft.fieldSources[field] = { source: SOURCE, confirmed: false };
  }

  const counts = {
    roles: draft.experience.length,
    qualifications: draft.education.length,
    skills: draft.skills.length,
    certifications: draft.certifications.length,
  };
  const hasAnyData =
    importedFields.size > 0 ||
    counts.roles + counts.qualifications + counts.skills + counts.certifications > 0;

  if (!hasAnyData) {
    throw new LinkedInExportError(
      "We opened your export but couldn't find any profile details in it. Make sure Profile.csv, Positions.csv, Education.csv, Skills.csv or Certifications.csv contain data.",
    );
  }

  const parts: string[] = [];
  if (importedFields.size) parts.push('profile details');
  if (counts.roles) parts.push(`${counts.roles} ${counts.roles === 1 ? 'role' : 'roles'}`);
  if (counts.qualifications) {
    parts.push(`${counts.qualifications} ${counts.qualifications === 1 ? 'qualification' : 'qualifications'}`);
  }
  if (counts.skills) parts.push(`${counts.skills} ${counts.skills === 1 ? 'skill' : 'skills'}`);
  if (counts.certifications) {
    parts.push(`${counts.certifications} ${counts.certifications === 1 ? 'certification' : 'certifications'}`);
  }

  return {
    draft,
    warnings,
    summary: `Read ${files.found.length} ${files.found.length === 1 ? 'file' : 'files'}: ${parts.join(', ')}.`,
  };
}


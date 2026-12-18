import type { CareerProfile } from './profileTypes';
import {
  PORTFOLIO_SECTION_LABELS,
  PORTFOLIO_SECTION_ORDER,
  type PortfolioAchievement,
  type PortfolioCertification,
  type PortfolioConfig,
  type PortfolioContact,
  type PortfolioEducation,
  type PortfolioExperience,
  type PortfolioProject,
  type PortfolioSectionSetting,
  type PortfolioSectionType,
  type PortfolioSnapshot,
  type PortfolioTheme,
  type PortfolioTypography,
  type PortfolioVisibility,
} from './portfolioTypes';

/* -------------------------------------------------------------------------- */
/* Theme and typography metadata                                              */
/* -------------------------------------------------------------------------- */

export interface PortfolioThemeMeta {
  id: PortfolioTheme;
  name: string;
  description: string;
  background: string;
  foreground: string;
  defaultAccent: string;
  defaultTypography: PortfolioTypography;
}

export const PORTFOLIO_THEMES: readonly PortfolioThemeMeta[] = [
  {
    id: 'editorial',
    name: 'Editorial light',
    description: 'Warm paper, oversized serif display and an asymmetric, magazine-like reading column.',
    background: '#faf7f0',
    foreground: '#171916',
    defaultAccent: '#9a5437',
    defaultTypography: 'editorial',
  },
  {
    id: 'minimal-dark',
    name: 'Minimal dark',
    description: 'Near-black canvas, compact sans typography and a dense two-column project grid.',
    background: '#111310',
    foreground: '#f3f0e8',
    defaultAccent: '#b8c3ac',
    defaultTypography: 'modern',
  },
  {
    id: 'contemporary',
    name: 'Contemporary neutral',
    description: 'Soft stone background, technical labels and a split hero with a portrait column.',
    background: '#f1efe8',
    foreground: '#20221d',
    defaultAccent: '#56634d',
    defaultTypography: 'technical',
  },
];

export const PORTFOLIO_TYPOGRAPHY: readonly {
  id: PortfolioTypography;
  name: string;
  description: string;
}[] = [
  { id: 'editorial', name: 'Editorial', description: 'DM Serif Display headings with Inter body text.' },
  { id: 'modern', name: 'Modern', description: 'Manrope headings with Inter body text.' },
  { id: 'technical', name: 'Technical', description: 'Inter headings with labelled, monospace details.' },
];

export function portfolioThemeMeta(theme: PortfolioTheme): PortfolioThemeMeta {
  return PORTFOLIO_THEMES.find((item) => item.id === theme) ?? PORTFOLIO_THEMES[0];
}

/* -------------------------------------------------------------------------- */
/* Colour accessibility                                                       */
/* -------------------------------------------------------------------------- */

export function normalizeHexColor(value: string): string | null {
  const clean = value.trim();
  const short = /^#?([0-9a-f]{3})$/i.exec(clean);
  if (short) {
    return `#${short[1]
      .split('')
      .map((char) => char + char)
      .join('')
      .toLowerCase()}`;
  }
  const full = /^#?([0-9a-f]{6})$/i.exec(clean);
  return full ? `#${full[1].toLowerCase()}` : null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex) ?? '#000000';
  return [
    Number.parseInt(clean.slice(1, 3), 16),
    Number.parseInt(clean.slice(3, 5), 16),
    Number.parseInt(clean.slice(5, 7), 16),
  ];
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Accent text must stay readable on the theme background (WCAG AA, 4.5:1). */
export function isAccentAccessible(accent: string, theme: PortfolioTheme): boolean {
  return contrastRatio(accent, portfolioThemeMeta(theme).background) >= 4.5;
}

/* -------------------------------------------------------------------------- */
/* Slugs                                                                      */
/* -------------------------------------------------------------------------- */

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function createPortfolioSlug(profile: CareerProfile): string {
  const base = slugify(profile.basics.fullName || profile.basics.headline || 'portfolio') || 'portfolio';
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${base.slice(0, 40)}-${suffix}`;
}

export function isValidPortfolioSlug(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/.test(value.trim());
}

export function portfolioPublicPath(slug: string): string {
  return `/p/${slug}`;
}

export function portfolioPublicUrl(slug: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${portfolioPublicPath(slug)}`;
}

/* -------------------------------------------------------------------------- */
/* Generation from the career profile                                         */
/* -------------------------------------------------------------------------- */

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const clean = value.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export function snapshotFromProfile(
  profile: CareerProfile,
  email = '',
): PortfolioSnapshot {
  const extras = profile.interviewData?.extras;
  return {
    fullName: profile.basics.fullName,
    headline: profile.basics.headline,
    about: profile.basics.bio,
    avatarUrl: profile.basics.avatarUrl,
    location: profile.basics.location,
    website: profile.basics.website,
    linkedinUrl: profile.basics.linkedinUrl,
    githubUsername: profile.basics.githubUsername,
    email,
    skills: unique(profile.skills.map((skill) => skill.name)),
    projects: profile.projects.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      url: item.url,
      languages: item.languages,
    })),
    experience: profile.experience.map((item) => ({
      id: item.id,
      title: item.title,
      company: item.company,
      location: item.location,
      startDate: item.startDate,
      endDate: item.endDate,
      current: item.current,
      description: item.description,
    })),
    education: profile.education.map((item) => ({
      id: item.id,
      school: item.school,
      degree: item.degree,
      startDate: item.startDate,
      endDate: item.endDate,
      description: item.description,
    })),
    achievements: (extras?.achievements ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      organization: item.organization,
      detail: item.detail,
      date: item.date,
    })),
    certifications: profile.certifications.map((item) => ({
      id: item.id,
      name: item.name,
      authority: item.authority,
      issueDate: item.issueDate,
      url: item.url,
    })),
  };
}

function defaultVisibility(): PortfolioVisibility {
  return {
    email: false,
    location: true,
    website: true,
    linkedin: true,
    github: true,
  };
}

function defaultSections(snapshot: PortfolioSnapshot): PortfolioSectionSetting[] {
  const has: Record<PortfolioSectionType, boolean> = {
    hero: Boolean(snapshot.fullName || snapshot.headline),
    about: Boolean(snapshot.about),
    skills: snapshot.skills.length > 0,
    projects: snapshot.projects.length > 0,
    experience: snapshot.experience.length > 0,
    education: snapshot.education.length > 0,
    achievements: snapshot.achievements.length > 0,
    certifications: snapshot.certifications.length > 0,
    contact: Boolean(
      snapshot.email ||
        snapshot.location ||
        snapshot.website ||
        snapshot.linkedinUrl ||
        snapshot.githubUsername,
    ),
  };
  return PORTFOLIO_SECTION_ORDER.map((type) => ({
    id: `section-${type}`,
    type,
    enabled: has[type],
  }));
}

function contactFromSnapshot(snapshot: PortfolioSnapshot): PortfolioContact {
  return {
    email: snapshot.email,
    location: snapshot.location,
    website: snapshot.website,
    linkedin: snapshot.linkedinUrl,
    github: snapshot.githubUsername ? `github.com/${snapshot.githubUsername}` : '',
  };
}

/** A complete first portfolio from the verified profile. */
export function generatePortfolioConfig(profile: CareerProfile, email = ''): PortfolioConfig {
  const snapshot = snapshotFromProfile(profile, email);
  const theme = PORTFOLIO_THEMES[0];
  return {
    version: 1,
    theme: theme.id,
    accentColor: theme.defaultAccent,
    typography: theme.defaultTypography,
    profileImage: snapshot.avatarUrl,
    headline: snapshot.headline,
    about: snapshot.about,
    contact: contactFromSnapshot(snapshot),
    visibility: defaultVisibility(),
    sections: defaultSections(snapshot),
    highlightedProjectIds: [],
    snapshot,
  };
}

/** Updates the public snapshot while keeping theme, ordering and highlights. */
export function refreshPortfolioFromProfile(
  config: PortfolioConfig,
  profile: CareerProfile,
  email = '',
): PortfolioConfig {
  const snapshot = snapshotFromProfile(profile, email);
  const projectIds = new Set(snapshot.projects.map((project) => project.id));
  return {
    ...config,
    profileImage: config.profileImage || snapshot.avatarUrl,
    headline: snapshot.headline,
    about: snapshot.about,
    contact: contactFromSnapshot(snapshot),
    sections: config.sections.map((section) =>
      section.type === 'hero' || section.type === 'contact'
        ? { ...section, enabled: true }
        : section,
    ),
    highlightedProjectIds: config.highlightedProjectIds.filter((id) => projectIds.has(id)),
    snapshot,
  };
}

/* -------------------------------------------------------------------------- */
/* Normalising saved JSON                                                     */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function toProject(value: unknown): PortfolioProject | null {
  if (!isRecord(value)) return null;
  return {
    id: str(value.id),
    name: str(value.name),
    description: str(value.description),
    url: str(value.url),
    languages: stringList(value.languages),
  };
}

function toExperience(value: unknown): PortfolioExperience | null {
  if (!isRecord(value)) return null;
  return {
    id: str(value.id),
    title: str(value.title),
    company: str(value.company),
    location: str(value.location),
    startDate: str(value.startDate),
    endDate: str(value.endDate),
    current: bool(value.current, false),
    description: str(value.description),
  };
}

function toEducation(value: unknown): PortfolioEducation | null {
  if (!isRecord(value)) return null;
  return {
    id: str(value.id),
    school: str(value.school),
    degree: str(value.degree),
    startDate: str(value.startDate),
    endDate: str(value.endDate),
    description: str(value.description),
  };
}

function toAchievement(value: unknown): PortfolioAchievement | null {
  if (!isRecord(value)) return null;
  return {
    id: str(value.id),
    title: str(value.title),
    organization: str(value.organization),
    detail: str(value.detail),
    date: str(value.date),
  };
}

function toCertification(value: unknown): PortfolioCertification | null {
  if (!isRecord(value)) return null;
  return {
    id: str(value.id),
    name: str(value.name),
    authority: str(value.authority),
    issueDate: str(value.issueDate),
    url: str(value.url),
  };
}

function toSnapshot(value: unknown, fallback: PortfolioSnapshot): PortfolioSnapshot {
  if (!isRecord(value)) return fallback;
  return {
    fullName: str(value.fullName),
    headline: str(value.headline),
    about: str(value.about),
    avatarUrl: str(value.avatarUrl),
    location: str(value.location),
    website: str(value.website),
    linkedinUrl: str(value.linkedinUrl),
    githubUsername: str(value.githubUsername),
    email: str(value.email),
    skills: stringList(value.skills),
    projects: Array.isArray(value.projects)
      ? value.projects.map(toProject).filter((item): item is PortfolioProject => item !== null)
      : [],
    experience: Array.isArray(value.experience)
      ? value.experience.map(toExperience).filter((item): item is PortfolioExperience => item !== null)
      : [],
    education: Array.isArray(value.education)
      ? value.education.map(toEducation).filter((item): item is PortfolioEducation => item !== null)
      : [],
    achievements: Array.isArray(value.achievements)
      ? value.achievements
          .map(toAchievement)
          .filter((item): item is PortfolioAchievement => item !== null)
      : [],
    certifications: Array.isArray(value.certifications)
      ? value.certifications
          .map(toCertification)
          .filter((item): item is PortfolioCertification => item !== null)
      : [],
  };
}

function toSections(value: unknown, fallback: PortfolioSectionSetting[]): PortfolioSectionSetting[] {
  const saved = Array.isArray(value)
    ? value
        .map((item) => {
          if (!isRecord(item)) return null;
          const type = str(item.type) as PortfolioSectionType;
          if (!PORTFOLIO_SECTION_ORDER.includes(type)) return null;
          return {
            id: str(item.id) || `section-${type}`,
            type,
            enabled: bool(item.enabled, true),
          };
        })
        .filter((item): item is PortfolioSectionSetting => item !== null)
    : [];

  const seen = new Set(saved.map((section) => section.type));
  const ordered = saved.filter(
    (section, index) => saved.findIndex((item) => item.type === section.type) === index,
  );
  for (const type of PORTFOLIO_SECTION_ORDER) {
    if (seen.has(type)) continue;
    ordered.push(
      fallback.find((section) => section.type === type) ?? {
        id: `section-${type}`,
        type,
        enabled: false,
      },
    );
  }
  return ordered;
}

/**
 * Reads saved config safely. Missing pieces fall back to a profile-generated
 * default, so an older or partially written row still renders.
 */
export function normalizePortfolioConfig(
  value: unknown,
  profile: CareerProfile,
  email = '',
): PortfolioConfig {
  const fallback = generatePortfolioConfig(profile, email);
  if (!isRecord(value) || value.version !== 1) return fallback;

  const theme = PORTFOLIO_THEMES.some((item) => item.id === value.theme)
    ? (value.theme as PortfolioTheme)
    : fallback.theme;
  const typography = PORTFOLIO_TYPOGRAPHY.some((item) => item.id === value.typography)
    ? (value.typography as PortfolioTypography)
    : fallback.typography;
  const accent = normalizeHexColor(str(value.accentColor)) ?? fallback.accentColor;
  const snapshot = toSnapshot(value.snapshot, fallback.snapshot);
  const contactRaw = isRecord(value.contact) ? value.contact : {};
  const visibilityRaw = isRecord(value.visibility) ? value.visibility : {};

  return {
    version: 1,
    theme,
    accentColor: isAccentAccessible(accent, theme)
      ? accent
      : portfolioThemeMeta(theme).defaultAccent,
    typography,
    profileImage: str(value.profileImage),
    headline: str(value.headline),
    about: str(value.about),
    contact: {
      email: str(contactRaw.email),
      location: str(contactRaw.location),
      website: str(contactRaw.website),
      linkedin: str(contactRaw.linkedin),
      github: str(contactRaw.github),
    },
    visibility: {
      email: bool(visibilityRaw.email, fallback.visibility.email),
      location: bool(visibilityRaw.location, fallback.visibility.location),
      website: bool(visibilityRaw.website, fallback.visibility.website),
      linkedin: bool(visibilityRaw.linkedin, fallback.visibility.linkedin),
      github: bool(visibilityRaw.github, fallback.visibility.github),
    },
    sections: toSections(value.sections, fallback.sections),
    highlightedProjectIds: stringList(value.highlightedProjectIds),
    snapshot,
  };
}

/** Whether a section has anything public to show. */
export function sectionHasContent(config: PortfolioConfig, type: PortfolioSectionType): boolean {
  const snapshot = config.snapshot;
  switch (type) {
    case 'hero':
      return Boolean(snapshot.fullName || config.headline);
    case 'about':
      return Boolean(config.about.trim());
    case 'skills':
      return snapshot.skills.length > 0;
    case 'projects':
      return snapshot.projects.length > 0;
    case 'experience':
      return snapshot.experience.length > 0;
    case 'education':
      return snapshot.education.length > 0;
    case 'achievements':
      return snapshot.achievements.length > 0;
    case 'certifications':
      return snapshot.certifications.length > 0;
    case 'contact':
      return Boolean(
        (config.visibility.email && config.contact.email) ||
          (config.visibility.location && config.contact.location) ||
          (config.visibility.website && config.contact.website) ||
          (config.visibility.linkedin && config.contact.linkedin) ||
          (config.visibility.github && config.contact.github),
      );
  }
}

export function portfolioSeo(config: PortfolioConfig, title: string): { title: string; description: string } {
  const name = config.snapshot.fullName || title || 'Portfolio';
  const headline = config.headline || config.snapshot.headline;
  const description =
    config.about.trim().slice(0, 155) ||
    [headline, config.snapshot.skills.slice(0, 5).join(', ')].filter(Boolean).join(' · ') ||
    `The portfolio of ${name}.`;
  return {
    title: headline ? `${name} — ${headline}` : name,
    description,
  };
}

export function sectionLabel(type: PortfolioSectionType): string {
  return PORTFOLIO_SECTION_LABELS[type];
}

/**
 * The public row must never carry details the owner hid. This removes hidden
 * contact fields and the content of disabled sections before anything is saved
 * to `public_config` (the column exposed by the public view).
 */
export function publicPortfolioConfig(config: PortfolioConfig): PortfolioConfig {
  const next = structuredClone(config);
  const enabled = new Set(
    next.sections.filter((section) => section.enabled).map((section) => section.type),
  );

  if (!next.visibility.email) {
    next.contact.email = '';
    next.snapshot.email = '';
  }
  if (!next.visibility.location) {
    next.contact.location = '';
    next.snapshot.location = '';
  }
  if (!next.visibility.website) {
    next.contact.website = '';
    next.snapshot.website = '';
  }
  if (!next.visibility.linkedin) {
    next.contact.linkedin = '';
    next.snapshot.linkedinUrl = '';
  }
  if (!next.visibility.github) {
    next.contact.github = '';
    next.snapshot.githubUsername = '';
  }

  if (!enabled.has('contact')) {
    next.contact = { email: '', location: '', website: '', linkedin: '', github: '' };
    next.visibility = {
      email: false,
      location: false,
      website: false,
      linkedin: false,
      github: false,
    };
  }

  if (!enabled.has('hero')) {
    next.headline = '';
    next.profileImage = '';
    next.snapshot.headline = '';
    next.snapshot.avatarUrl = '';
  }
  if (!enabled.has('about')) {
    next.about = '';
    next.snapshot.about = '';
  }
  if (!enabled.has('skills')) next.snapshot.skills = [];
  if (!enabled.has('projects')) {
    next.snapshot.projects = [];
    next.highlightedProjectIds = [];
  } else {
    const projectIds = new Set(next.snapshot.projects.map((project) => project.id));
    next.highlightedProjectIds = next.highlightedProjectIds.filter((id) => projectIds.has(id));
  }
  if (!enabled.has('experience')) next.snapshot.experience = [];
  if (!enabled.has('education')) next.snapshot.education = [];
  if (!enabled.has('achievements')) next.snapshot.achievements = [];
  if (!enabled.has('certifications')) next.snapshot.certifications = [];

  return next;
}

/**
 * Portfolio website document (Chunk 6).
 *
 * A portfolio stores a public-safe snapshot of the career profile plus the
 * owner's customisation. The snapshot is what anonymous visitors read; the
 * private career profile is never exposed through the public portfolio row.
 */

export type PortfolioTheme = 'editorial' | 'minimal-dark' | 'contemporary';

export type PortfolioTypography = 'editorial' | 'modern' | 'technical';

export type PortfolioSectionType =
  | 'hero'
  | 'about'
  | 'skills'
  | 'projects'
  | 'experience'
  | 'education'
  | 'achievements'
  | 'certifications'
  | 'contact';

export interface PortfolioSectionSetting {
  id: string;
  type: PortfolioSectionType;
  enabled: boolean;
}

export interface PortfolioVisibility {
  email: boolean;
  location: boolean;
  website: boolean;
  linkedin: boolean;
  github: boolean;
}

export interface PortfolioContact {
  email: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface PortfolioProject {
  id: string;
  name: string;
  description: string;
  url: string;
  languages: string[];
}

export interface PortfolioExperience {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface PortfolioEducation {
  id: string;
  school: string;
  degree: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface PortfolioAchievement {
  id: string;
  title: string;
  organization: string;
  detail: string;
  date: string;
}

export interface PortfolioCertification {
  id: string;
  name: string;
  authority: string;
  issueDate: string;
  url: string;
}

/** Public-safe snapshot copied from the career profile. */
export interface PortfolioSnapshot {
  fullName: string;
  headline: string;
  about: string;
  avatarUrl: string;
  location: string;
  website: string;
  linkedinUrl: string;
  githubUsername: string;
  email: string;
  skills: string[];
  projects: PortfolioProject[];
  experience: PortfolioExperience[];
  education: PortfolioEducation[];
  achievements: PortfolioAchievement[];
  certifications: PortfolioCertification[];
}

export interface PortfolioConfig {
  version: 1;
  theme: PortfolioTheme;
  accentColor: string;
  typography: PortfolioTypography;
  profileImage: string;
  headline: string;
  about: string;
  contact: PortfolioContact;
  visibility: PortfolioVisibility;
  sections: PortfolioSectionSetting[];
  highlightedProjectIds: string[];
  snapshot: PortfolioSnapshot;
}

export const PORTFOLIO_SECTION_LABELS: Record<PortfolioSectionType, string> = {
  hero: 'Hero',
  about: 'About',
  skills: 'Skills',
  projects: 'Projects',
  experience: 'Experience',
  education: 'Education',
  achievements: 'Achievements',
  certifications: 'Certifications',
  contact: 'Contact',
};

export const PORTFOLIO_SECTION_ORDER: readonly PortfolioSectionType[] = [
  'hero',
  'about',
  'skills',
  'projects',
  'experience',
  'education',
  'achievements',
  'certifications',
  'contact',
];

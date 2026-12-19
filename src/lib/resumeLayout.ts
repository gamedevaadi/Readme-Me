import type { CSSProperties } from 'react';
import type { TemplateId } from '../content/landing';

/**
 * One typographic source of truth shared by the HTML preview and the PDF
 * writer. Values are in PostScript points; the preview paper is approximately
 * A4 width, so 1pt maps cleanly to 1px there.
 */

export type ResumeFontFamily = 'sans' | 'serif';
export type ResumeHeaderLayout = 'stacked' | 'split' | 'centered';

export interface ResumeTemplateStyle {
  margin: number;
  nameFamily: ResumeFontFamily;
  bodyFamily: ResumeFontFamily;
  nameSize: number;
  nameTracking: number;
  headlineSize: number;
  headingSize: number;
  headingTracking: number;
  entryTitleSize: number;
  subtitleSize: number;
  bodySize: number;
  metaSize: number;
  contactSize: number;
  lineHeight: number;
  headingLineHeight: number;
  entryLineHeight: number;
  sectionGap: number;
  entryGap: number;
  headingGap: number;
  headerGap: number;
  contactGap: number;
  bulletIndent: number;
  headingRule: boolean;
  headingUppercase: boolean;
  headerRule: boolean;
  headerLayout: ResumeHeaderLayout;
  contactAlign: 'left' | 'right' | 'center';
  accent: string;
}

export const RESUME_TEMPLATE_STYLES: Record<TemplateId, ResumeTemplateStyle> = {
  ledger: {
    margin: 54,
    nameFamily: 'serif',
    bodyFamily: 'serif',
    nameSize: 24,
    nameTracking: -0.015,
    headlineSize: 9.8,
    headingSize: 9.8,
    headingTracking: 0.1,
    entryTitleSize: 10.8,
    subtitleSize: 9.6,
    bodySize: 9.7,
    metaSize: 8.6,
    contactSize: 8.8,
    lineHeight: 1.38,
    headingLineHeight: 1.2,
    entryLineHeight: 1.38,
    sectionGap: 12,
    entryGap: 8,
    headingGap: 6,
    headerGap: 7,
    contactGap: 10,
    bulletIndent: 12,
    headingRule: true,
    headingUppercase: true,
    headerRule: true,
    headerLayout: 'stacked',
    contactAlign: 'left',
    accent: '#171916',
  },
  column: {
    margin: 48,
    nameFamily: 'sans',
    bodyFamily: 'sans',
    nameSize: 27,
    nameTracking: -0.045,
    headlineSize: 9.6,
    headingSize: 8.9,
    headingTracking: 0.15,
    entryTitleSize: 10.2,
    subtitleSize: 9.1,
    bodySize: 9.2,
    metaSize: 8.3,
    contactSize: 8.5,
    lineHeight: 1.4,
    headingLineHeight: 1.25,
    entryLineHeight: 1.4,
    sectionGap: 11,
    entryGap: 8,
    headingGap: 5,
    headerGap: 7,
    contactGap: 7,
    bulletIndent: 11,
    headingRule: false,
    headingUppercase: true,
    headerRule: false,
    headerLayout: 'stacked',
    contactAlign: 'left',
    accent: '#3f5d4b',
  },
  editorial: {
    margin: 56,
    nameFamily: 'serif',
    bodyFamily: 'sans',
    nameSize: 35,
    nameTracking: -0.035,
    headlineSize: 9.4,
    headingSize: 11.5,
    headingTracking: 0,
    entryTitleSize: 10.8,
    subtitleSize: 9.4,
    bodySize: 9.5,
    metaSize: 8.4,
    contactSize: 8.5,
    lineHeight: 1.42,
    headingLineHeight: 1.2,
    entryLineHeight: 1.4,
    sectionGap: 13,
    entryGap: 8,
    headingGap: 6,
    headerGap: 9,
    contactGap: 8,
    bulletIndent: 12,
    headingRule: true,
    headingUppercase: false,
    headerRule: true,
    headerLayout: 'split',
    contactAlign: 'right',
    accent: '#b66b4b',
  },
  grid: {
    margin: 56,
    nameFamily: 'sans',
    bodyFamily: 'sans',
    nameSize: 22,
    nameTracking: -0.035,
    headlineSize: 9.3,
    headingSize: 8.5,
    headingTracking: 0.13,
    entryTitleSize: 10.2,
    subtitleSize: 9.1,
    bodySize: 9.4,
    metaSize: 8.3,
    contactSize: 8.4,
    lineHeight: 1.42,
    headingLineHeight: 1.25,
    entryLineHeight: 1.4,
    sectionGap: 14,
    entryGap: 9,
    headingGap: 5,
    headerGap: 8,
    contactGap: 8,
    bulletIndent: 12,
    headingRule: true,
    headingUppercase: true,
    headerRule: true,
    headerLayout: 'stacked',
    contactAlign: 'left',
    accent: '#171916',
  },
  monograph: {
    margin: 64,
    nameFamily: 'serif',
    bodyFamily: 'serif',
    nameSize: 22,
    nameTracking: 0.03,
    headlineSize: 9.4,
    headingSize: 9.6,
    headingTracking: 0.16,
    entryTitleSize: 10.8,
    subtitleSize: 9.5,
    bodySize: 9.6,
    metaSize: 8.5,
    contactSize: 8.6,
    lineHeight: 1.45,
    headingLineHeight: 1.3,
    entryLineHeight: 1.42,
    sectionGap: 14,
    entryGap: 9,
    headingGap: 6,
    headerGap: 8,
    contactGap: 10,
    bulletIndent: 13,
    headingRule: false,
    headingUppercase: true,
    headerRule: true,
    headerLayout: 'centered',
    contactAlign: 'center',
    accent: '#4d4a42',
  },
};

export function resumeTemplateStyle(templateId: TemplateId): ResumeTemplateStyle {
  return RESUME_TEMPLATE_STYLES[templateId] ?? RESUME_TEMPLATE_STYLES.ledger;
}

/** CSS custom properties consumed by ResumePreview.module.css. */
export function resumeStyleVariables(style: ResumeTemplateStyle): CSSProperties {
  return {
    '--doc-margin': `${style.margin}px`,
    '--doc-name-size': `${style.nameSize}px`,
    '--doc-name-tracking': `${style.nameTracking}em`,
    '--doc-headline-size': `${style.headlineSize}px`,
    '--doc-heading-size': `${style.headingSize}px`,
    '--doc-heading-tracking': `${style.headingTracking}em`,
    '--doc-entry-title-size': `${style.entryTitleSize}px`,
    '--doc-subtitle-size': `${style.subtitleSize}px`,
    '--doc-body-size': `${style.bodySize}px`,
    '--doc-meta-size': `${style.metaSize}px`,
    '--doc-contact-size': `${style.contactSize}px`,
    '--doc-line-height': String(style.lineHeight),
    '--doc-heading-line-height': String(style.headingLineHeight),
    '--doc-entry-line-height': String(style.entryLineHeight),
    '--doc-section-gap': `${style.sectionGap}px`,
    '--doc-entry-gap': `${style.entryGap}px`,
    '--doc-heading-gap': `${style.headingGap}px`,
    '--doc-header-gap': `${style.headerGap}px`,
    '--doc-contact-gap': `${style.contactGap}px`,
    '--doc-bullet-indent': `${style.bulletIndent}px`,
    '--doc-accent': style.accent,
  } as CSSProperties;
}

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#171916';
  return [
    Number.parseInt(clean.slice(1, 3), 16) / 255,
    Number.parseInt(clean.slice(3, 5), 16) / 255,
    Number.parseInt(clean.slice(5, 7), 16) / 255,
  ];
}

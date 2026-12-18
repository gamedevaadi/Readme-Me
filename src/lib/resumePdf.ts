import type { TemplateId } from '../content/landing';
import type { ResumeDocument, ResumeEntry, ResumeSection } from './resumeTypes';

/* -------------------------------------------------------------------------- */
/* PDF primitives                                                             */
/* -------------------------------------------------------------------------- */

const PAGE_WIDTH = 595.28; // A4 points
const PAGE_HEIGHT = 841.89;

type FontKey = 'sans' | 'sansBold' | 'sansItalic' | 'serif' | 'serifBold' | 'serifItalic';

const FONT_RESOURCE: Record<FontKey, string> = {
  sans: 'F1',
  sansBold: 'F2',
  sansItalic: 'F3',
  serif: 'F4',
  serifBold: 'F5',
  serifItalic: 'F6',
};

const FONT_OBJECTS: Record<FontKey, string> = {
  sans: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  sansBold: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  sansItalic: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>',
  serif: '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>',
  serifBold: '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
  serifItalic: '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>',
};

function ascii(value: string): string {
  return value
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '?');
}

function pdfString(value: string): string {
  const clean = ascii(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  return `(${clean})`;
}

function number(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

function measure(text: string, size: number, font: FontKey): number {
  let width = 0;
  for (const char of text) {
    let factor = 0.52;
    if (char === ' ') factor = 0.28;
    else if (/[ilI.,:;|!'`]/.test(char)) factor = 0.27;
    else if (/[mwMW@]/.test(char)) factor = 0.86;
    else if (/[A-Z]/.test(char)) factor = 0.66;
    else if (/[0-9]/.test(char)) factor = 0.56;
    else if (/[()[\]{}]/.test(char)) factor = 0.34;
    width += factor;
  }
  const familyFactor = font.startsWith('serif') ? 1.01 : 1;
  const weightFactor = font.endsWith('Bold') ? 1.045 : 1;
  return width * size * familyFactor * weightFactor;
}

interface WrapOptions {
  size: number;
  font: FontKey;
  maxWidth: number;
}

function wrapText(text: string, { size, font, maxWidth }: WrapOptions): string[] {
  const safeWidth = maxWidth * 0.97;
  const paragraphs = ascii(text).split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = '';

    const pushWord = (word: string) => {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, size, font) <= safeWidth) {
        line = candidate;
        return;
      }
      if (line) lines.push(line);
      if (measure(word, size, font) <= safeWidth) {
        line = word;
        return;
      }
      // A single long word (URL, code identifier) is split so nothing clips.
      let chunk = '';
      for (const char of word) {
        if (measure(chunk + char, size, font) > safeWidth && chunk) {
          lines.push(chunk);
          chunk = char;
        } else {
          chunk += char;
        }
      }
      line = chunk;
    };

    for (const word of words) pushWord(word);
    if (line) lines.push(line);
  }

  return lines;
}

/* -------------------------------------------------------------------------- */
/* Template typography                                                        */
/* -------------------------------------------------------------------------- */

interface PdfTemplateStyle {
  margin: number;
  nameFamily: 'sans' | 'serif';
  bodyFamily: 'sans' | 'serif';
  nameSize: number;
  headlineSize: number;
  headingSize: number;
  bodySize: number;
  smallSize: number;
  lineHeight: number;
  sectionGap: number;
  entryGap: number;
  centerHeader: boolean;
  headingRule: boolean;
  headingUppercase: boolean;
  accent: [number, number, number];
}

const TEMPLATE_STYLES: Record<TemplateId, PdfTemplateStyle> = {
  ledger: {
    margin: 52,
    nameFamily: 'serif',
    bodyFamily: 'serif',
    nameSize: 22,
    headlineSize: 9.5,
    headingSize: 9.6,
    bodySize: 9.4,
    smallSize: 8.2,
    lineHeight: 1.34,
    sectionGap: 9,
    entryGap: 7,
    centerHeader: false,
    headingRule: true,
    headingUppercase: true,
    accent: [0.09, 0.1, 0.09],
  },
  column: {
    margin: 48,
    nameFamily: 'sans',
    bodyFamily: 'sans',
    nameSize: 25,
    headlineSize: 9.5,
    headingSize: 8.8,
    bodySize: 9.1,
    smallSize: 8,
    lineHeight: 1.35,
    sectionGap: 10,
    entryGap: 7,
    centerHeader: false,
    headingRule: false,
    headingUppercase: true,
    accent: [0.25, 0.36, 0.29],
  },
  editorial: {
    margin: 54,
    nameFamily: 'serif',
    bodyFamily: 'sans',
    nameSize: 31,
    headlineSize: 9.2,
    headingSize: 11,
    bodySize: 9.2,
    smallSize: 8,
    lineHeight: 1.38,
    sectionGap: 10,
    entryGap: 7,
    centerHeader: false,
    headingRule: true,
    headingUppercase: false,
    accent: [0.71, 0.42, 0.29],
  },
  grid: {
    margin: 54,
    nameFamily: 'sans',
    bodyFamily: 'sans',
    nameSize: 20,
    headlineSize: 9,
    headingSize: 8.2,
    bodySize: 9.1,
    smallSize: 8,
    lineHeight: 1.38,
    sectionGap: 11,
    entryGap: 8,
    centerHeader: false,
    headingRule: true,
    headingUppercase: true,
    accent: [0.09, 0.1, 0.09],
  },
  monograph: {
    margin: 62,
    nameFamily: 'serif',
    bodyFamily: 'serif',
    nameSize: 20,
    headlineSize: 9.2,
    headingSize: 9.2,
    bodySize: 9.3,
    smallSize: 8.1,
    lineHeight: 1.4,
    sectionGap: 11,
    entryGap: 8,
    centerHeader: true,
    headingRule: false,
    headingUppercase: true,
    accent: [0.3, 0.29, 0.26],
  },
};

function bodyFont(style: PdfTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serif' : 'sans';
}

function boldFont(style: PdfTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serifBold' : 'sansBold';
}

function italicFont(style: PdfTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serifItalic' : 'sansItalic';
}

function nameFont(style: PdfTemplateStyle): FontKey {
  return style.nameFamily === 'serif' ? 'serifBold' : 'sansBold';
}

/* -------------------------------------------------------------------------- */
/* Page layout                                                                */
/* -------------------------------------------------------------------------- */

interface LinkAnnotation {
  x: number;
  y: number;
  width: number;
  height: number;
  url: string;
}

interface PdfPage {
  commands: string[];
  links: LinkAnnotation[];
}

class ResumeLayout {
  readonly style: PdfTemplateStyle;
  readonly pages: PdfPage[] = [];
  y = 0;

  constructor(style: PdfTemplateStyle) {
    this.style = style;
    this.newPage();
  }

  get contentWidth(): number {
    return PAGE_WIDTH - this.style.margin * 2;
  }

  get page(): PdfPage {
    return this.pages[this.pages.length - 1];
  }

  newPage() {
    this.pages.push({ commands: [], links: [] });
    this.y = this.style.margin;
  }

  ensure(space: number) {
    if (this.y + space > PAGE_HEIGHT - this.style.margin) this.newPage();
  }

  move(space: number) {
    this.ensure(space);
    this.y += space;
  }

  private drawText(
    text: string,
    x: number,
    yTop: number,
    font: FontKey,
    size: number,
    color: [number, number, number] = [0.09, 0.1, 0.09],
  ) {
    const baseline = PAGE_HEIGHT - yTop - size;
    this.page.commands.push(
      `BT /${FONT_RESOURCE[font]} ${number(size)} Tf ${number(color[0])} ${number(color[1])} ${number(color[2])} rg 1 0 0 1 ${number(x)} ${number(baseline)} Tm ${pdfString(text)} Tj ET`,
    );
  }

  private addLink(x: number, yTop: number, width: number, height: number, url: string) {
    if (!url.trim()) return;
    this.page.links.push({
      x,
      y: PAGE_HEIGHT - yTop - height,
      width,
      height,
      url,
    });
  }

  rule(yTop: number, color: [number, number, number], width = 0.6) {
    this.page.commands.push(
      `q ${number(color[0])} ${number(color[1])} ${number(color[2])} RG ${number(width)} w ${number(this.style.margin)} ${number(PAGE_HEIGHT - yTop)} m ${number(PAGE_WIDTH - this.style.margin)} ${number(PAGE_HEIGHT - yTop)} l S Q`,
    );
  }

  paragraph(
    text: string,
    options: {
      font?: FontKey;
      size?: number;
      indent?: number;
      color?: [number, number, number];
      link?: string;
      lineHeight?: number;
    } = {},
  ) {
    const clean = text.trim();
    if (!clean) return;
    const font = options.font ?? bodyFont(this.style);
    const size = options.size ?? this.style.bodySize;
    const indent = options.indent ?? 0;
    const lineHeight = (options.lineHeight ?? this.style.lineHeight) * size;
    const lines = wrapText(clean, { size, font, maxWidth: this.contentWidth - indent });

    for (const line of lines) {
      this.ensure(lineHeight);
      this.drawText(line, this.style.margin + indent, this.y, font, size, options.color);
      if (options.link) {
        this.addLink(
          this.style.margin + indent,
          this.y,
          measure(line, size, font),
          size,
          options.link,
        );
      }
      this.y += lineHeight;
    }
  }

  heading(title: string) {
    const style = this.style;
    this.ensure(style.headingSize * 2.4);
    this.y += 2;
    const text = style.headingUppercase ? title.toUpperCase() : title;
    this.drawText(text, style.margin, this.y, boldFont(style), style.headingSize, style.accent);
    this.y += style.headingSize * 1.35;
    if (style.headingRule) {
      this.rule(this.y - 1, [0.82, 0.81, 0.76], 0.55);
      this.y += 4;
    } else {
      this.y += 2;
    }
  }

  sectionGap() {
    this.y += this.style.sectionGap;
  }

  entryGap() {
    this.y += this.style.entryGap;
  }

  titleLine(title: string, meta: string) {
    const style = this.style;
    const size = style.bodySize + 1.1;
    const font = boldFont(style);
    const metaFont = bodyFont(style);
    const metaSize = style.smallSize;
    const metaWidth = meta ? measure(meta, metaSize, metaFont) : 0;
    const metaOnFirstLine = Boolean(meta) && metaWidth <= this.contentWidth * 0.5;
    const titleWidth = metaOnFirstLine
      ? Math.max(60, this.contentWidth - metaWidth - 12)
      : this.contentWidth;
    const lines = wrapText(title, { size, font, maxWidth: titleWidth });
    const lineHeight = size * 1.32;

    this.ensure(lineHeight * Math.max(1, lines.length));
    lines.forEach((line, index) => {
      this.drawText(line, style.margin, this.y, font, size);
      if (index === 0 && metaOnFirstLine) {
        const x = PAGE_WIDTH - style.margin - metaWidth;
        this.drawText(meta, x, this.y + 0.4, metaFont, metaSize, [0.36, 0.36, 0.32]);
      }
      this.y += lineHeight;
    });

    if (meta && !metaOnFirstLine) {
      this.ensure(metaSize * 1.5);
      const x = PAGE_WIDTH - style.margin - metaWidth;
      this.drawText(meta, x, this.y, metaFont, metaSize, [0.36, 0.36, 0.32]);
      this.y += metaSize * 1.5;
    }
  }

  subtitle(text: string) {
    if (!text.trim()) return;
    this.paragraph(text, {
      font: italicFont(this.style),
      size: this.style.bodySize,
      color: [0.36, 0.36, 0.32],
    });
  }

  bullet(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const style = this.style;
    const size = style.bodySize;
    const font = bodyFont(style);
    const indent = 12;
    const lineHeight = style.lineHeight * size;
    const lines = wrapText(clean, { size, font, maxWidth: this.contentWidth - indent });

    this.ensure(lineHeight * Math.min(2, lines.length));
    lines.forEach((line, index) => {
      this.ensure(lineHeight);
      if (index === 0) {
        this.drawText('-', style.margin + 2, this.y, font, size, style.accent);
      }
      this.drawText(line, style.margin + indent, this.y, font, size);
      this.y += lineHeight;
    });
  }

  tags(values: string[]) {
    if (!values.length) return;
    this.paragraph(values.join('  ·  '), { size: this.style.bodySize });
  }

  contact(
    items: { value: string; href?: string }[],
  ) {
    const style = this.style;
    const size = style.smallSize;
    const font = bodyFont(style);
    const gap = 11;
    const total = items.reduce(
      (sum, item) => sum + measure(item.value, size, font) + gap,
      -gap,
    );
    const centered = style.centerHeader && total <= this.contentWidth;
    let x = centered ? (PAGE_WIDTH - total) / 2 : style.margin;
    let y = this.y;
    const lineHeight = size * 1.5;

    for (const item of items) {
      const width = measure(item.value, size, font);
      if (x + width > PAGE_WIDTH - style.margin) {
        x = style.margin;
        y += lineHeight;
      }
      this.drawText(item.value, x, y, font, size, [0.36, 0.36, 0.32]);
      if (item.href) this.addLink(x, y, width, size, item.href);
      x += width;
      if (item !== items[items.length - 1]) {
        this.drawText('·', x + gap / 2 - 2, y, font, size, [0.6, 0.6, 0.55]);
        x += gap;
      }
    }
    this.y = y + lineHeight;
  }
}

/* -------------------------------------------------------------------------- */
/* Rendering the document                                                     */
/* -------------------------------------------------------------------------- */

function href(value: string, kind: 'url' | 'email' | 'phone' = 'url'): string {
  const clean = value.trim();
  if (!clean) return '';
  if (kind === 'email') return `mailto:${clean}`;
  if (kind === 'phone') return `tel:${clean.replace(/[^\d+]/g, '')}`;
  return /^[a-z][a-z0-9+.-]*:/i.test(clean) ? clean : `https://${clean}`;
}

function renderEntry(layout: ResumeLayout, entry: ResumeEntry) {
  if (!entry.title && !entry.subtitle && !entry.summary && entry.bullets.length === 0) return;
  const meta = [entry.location, entry.date].filter(Boolean).join(' · ');
  layout.titleLine(entry.title || entry.subtitle, meta);
  if (entry.title && entry.subtitle) layout.subtitle(entry.subtitle);
  if (entry.summary) layout.paragraph(entry.summary);
  for (const bullet of entry.bullets) layout.bullet(bullet);
  if (entry.url) {
    layout.paragraph(entry.url.replace(/^https?:\/\//i, ''), {
      size: layout.style.smallSize,
      link: href(entry.url),
      color: layout.style.accent,
    });
  }
  layout.entryGap();
}

function renderSection(layout: ResumeLayout, section: ResumeSection) {
  if (!section.visible) return;
  const hasText = section.text.trim().length > 0;
  const hasTags = section.tags.length > 0;
  const hasEntries = section.entries.length > 0;
  if (!hasText && !hasTags && !hasEntries) return;

  layout.heading(section.title);
  if (hasText) layout.paragraph(section.text);
  if (hasTags) layout.tags(section.tags);
  for (const entry of section.entries) renderEntry(layout, entry);
  layout.sectionGap();
}

function renderDocument(document: ResumeDocument, style: PdfTemplateStyle): ResumeLayout {
  const layout = new ResumeLayout(style);
  const contact = document.contact;

  const name = contact.fullName || 'Resume';
  layout.ensure(style.nameSize * 1.4);
  layout.paragraph(name, {
    font: nameFont(style),
    size: style.nameSize,
    lineHeight: 1.05,
  });

  if (contact.headline) {
    layout.paragraph(contact.headline, {
      size: style.headlineSize,
      color: [0.36, 0.36, 0.32],
      lineHeight: 1.5,
    });
  }

  const contactItems = [
    { value: contact.email, href: href(contact.email, 'email') },
    { value: contact.phone, href: href(contact.phone, 'phone') },
    { value: contact.location },
    { value: contact.website, href: href(contact.website) },
    { value: contact.linkedin, href: href(contact.linkedin) },
    { value: contact.github, href: href(contact.github) },
  ].filter((item) => item.value.trim());

  if (contactItems.length) {
    layout.move(3);
    layout.contact(contactItems);
  }

  layout.move(8);
  layout.rule(layout.y, [0.82, 0.81, 0.76], 0.6);
  layout.move(6);

  for (const section of document.sections) renderSection(layout, section);
  return layout;
}

/* -------------------------------------------------------------------------- */
/* PDF file assembly                                                          */
/* -------------------------------------------------------------------------- */

export function buildResumePdf(document: ResumeDocument, templateId: TemplateId): Uint8Array {
  const style = TEMPLATE_STYLES[templateId] ?? TEMPLATE_STYLES.ledger;
  const layout = renderDocument(document, style);

  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObject('');
  const pagesId = addObject('');
  const fontIds = Object.fromEntries(
    (Object.keys(FONT_OBJECTS) as FontKey[]).map((font) => [font, addObject(FONT_OBJECTS[font])]),
  ) as Record<FontKey, number>;

  const fontResources = (Object.keys(FONT_RESOURCE) as FontKey[])
    .map((font) => `/${FONT_RESOURCE[font]} ${fontIds[font]} 0 R`)
    .join(' ');

  const pageIds: number[] = [];
  for (const page of layout.pages) {
    const content = page.commands.join('\n');
    const contentId = addObject(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

    const annotationIds = page.links.map((link) =>
      addObject(
        `<< /Type /Annot /Subtype /Link /Rect [${number(link.x)} ${number(link.y)} ${number(
          link.x + link.width,
        )} ${number(link.y + link.height)}] /Border [0 0 0] /A << /S /URI /URI ${pdfString(
          link.url,
        )} >> >>`,
      ),
    );

    const annotations = annotationIds.length
      ? `/Annots [${annotationIds.map((id) => `${id} 0 R`).join(' ')}]`
      : '';

    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${number(PAGE_WIDTH)} ${number(
        PAGE_HEIGHT,
      )}] /Resources << /Font << ${fontResources} >> >> /Contents ${contentId} 0 R ${annotations} >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let index = 0; index < pdf.length; index += 1) {
    bytes[index] = pdf.charCodeAt(index) & 0xff;
  }
  return bytes;
}

export function createResumePdfBlob(document: ResumeDocument, templateId: TemplateId): Blob {
  const bytes = buildResumePdf(document, templateId);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function downloadResumePdf(
  document: ResumeDocument,
  templateId: TemplateId,
  filename: string,
): void {
  const blob = createResumePdfBlob(document, templateId);
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

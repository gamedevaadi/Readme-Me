import type { TemplateId } from '../content/landing';
import {
  hexToRgb01,
  resumeTemplateStyle,
  type ResumeTemplateStyle,
} from './resumeLayout';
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
  const safeWidth = maxWidth * 0.965;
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

/** Splits an over-long contact token at punctuation before falling back to characters. */
function splitLongToken(
  value: string,
  size: number,
  font: FontKey,
  maxWidth: number,
): string[] {
  let remaining = value;
  const chunks: string[] = [];
  const safeWidth = maxWidth * 0.965;

  while (remaining) {
    if (measure(remaining, size, font) <= safeWidth) {
      chunks.push(remaining);
      break;
    }
    let cut = remaining.length;
    while (cut > 1 && measure(remaining.slice(0, cut), size, font) > safeWidth) cut -= 1;
    const minimum = Math.max(1, Math.floor(cut * 0.55));
    for (let index = cut; index >= minimum; index -= 1) {
      if (/[@/._:+-]/.test(remaining[index - 1])) {
        cut = index;
        break;
      }
    }
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }

  return chunks;
}

/* -------------------------------------------------------------------------- */
/* Fonts and colours                                                          */
/* -------------------------------------------------------------------------- */

function bodyFont(style: ResumeTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serif' : 'sans';
}

function boldFont(style: ResumeTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serifBold' : 'sansBold';
}

function italicFont(style: ResumeTemplateStyle): FontKey {
  return style.bodyFamily === 'serif' ? 'serifItalic' : 'sansItalic';
}

function nameFont(style: ResumeTemplateStyle): FontKey {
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

interface ContactItem {
  value: string;
  href?: string;
  width: number;
}

interface ParagraphOptions {
  font?: FontKey;
  size?: number;
  indent?: number;
  color?: [number, number, number];
  link?: string;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
}

class ResumeLayout {
  readonly style: ResumeTemplateStyle;
  readonly pages: PdfPage[] = [];
  y = 0;

  constructor(style: ResumeTemplateStyle) {
    this.style = style;
    this.newPage();
  }

  get contentWidth(): number {
    return PAGE_WIDTH - this.style.margin * 2;
  }

  get page(): PdfPage {
    return this.pages[this.pages.length - 1];
  }

  get accent(): [number, number, number] {
    return hexToRgb01(this.style.accent);
  }

  newPage() {
    this.pages.push({ commands: [], links: [] });
    this.y = this.style.margin;
  }

  trimTrailingEmptyPages() {
    while (this.pages.length > 1 && this.page.commands.length === 0) this.pages.pop();
  }

  ensure(space: number) {
    if (this.y + space > PAGE_HEIGHT - this.style.margin) this.newPage();
  }

  advance(space: number) {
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
      `BT /${FONT_RESOURCE[font]} ${number(size)} Tf ${number(color[0])} ${number(
        color[1],
      )} ${number(color[2])} rg 1 0 0 1 ${number(x)} ${number(baseline)} Tm ${pdfString(
        text,
      )} Tj ET`,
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
      `q ${number(color[0])} ${number(color[1])} ${number(color[2])} RG ${number(
        width,
      )} w ${number(this.style.margin)} ${number(PAGE_HEIGHT - yTop)} m ${number(
        PAGE_WIDTH - this.style.margin,
      )} ${number(PAGE_HEIGHT - yTop)} l S Q`,
    );
  }

  paragraph(text: string, options: ParagraphOptions = {}) {
    const clean = text.trim();
    if (!clean) return;
    const font = options.font ?? bodyFont(this.style);
    const size = options.size ?? this.style.bodySize;
    const indent = options.indent ?? 0;
    const lineHeight = (options.lineHeight ?? this.style.lineHeight) * size;
    const align = options.align ?? 'left';
    const lines = wrapText(clean, {
      size,
      font,
      maxWidth: this.contentWidth - indent,
    });

    for (const line of lines) {
      this.ensure(lineHeight);
      const width = measure(line, size, font);
      const x =
        align === 'center'
          ? this.style.margin + (this.contentWidth - width) / 2
          : align === 'right'
            ? PAGE_WIDTH - this.style.margin - width
            : this.style.margin + indent;
      this.drawText(line, x, this.y, font, size, options.color);
      if (options.link) this.addLink(x, this.y, width, size, options.link);
      this.y += lineHeight;
    }
  }

  heading(title: string) {
    const style = this.style;
    // Keep the heading with at least two lines of the following content.
    this.ensure(style.headingSize * style.headingLineHeight + style.bodySize * 3);
    this.y += 1;
    const text = style.headingUppercase ? title.toUpperCase() : title;
    this.drawText(text, style.margin, this.y, boldFont(style), style.headingSize, this.accent);
    this.y += style.headingSize * style.headingLineHeight;
    if (style.headingRule) {
      this.rule(this.y - 1, [0.82, 0.81, 0.76], 0.55);
      this.y += 4;
    } else {
      this.y += 2;
    }
  }

  sectionGap() {
    this.advance(this.style.sectionGap);
  }

  entryGap() {
    this.advance(this.style.entryGap);
  }

  titleLine(title: string, meta: string) {
    const style = this.style;
    const size = style.entryTitleSize;
    const font = boldFont(style);
    const metaFont = bodyFont(style);
    const metaSize = style.metaSize;
    const metaWidth = meta ? measure(meta, metaSize, metaFont) : 0;
    const metaOnFirstLine = Boolean(meta) && metaWidth <= this.contentWidth * 0.55;
    const titleWidth = metaOnFirstLine
      ? Math.max(80, this.contentWidth - metaWidth - 14)
      : this.contentWidth;
    const lines = wrapText(title, { size, font, maxWidth: titleWidth });
    const lineHeight = size * style.entryLineHeight;

    this.ensure(
      lineHeight * Math.max(1, lines.length) + (meta && !metaOnFirstLine ? metaSize * 1.5 : 0),
    );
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
      size: this.style.subtitleSize,
      color: [0.36, 0.36, 0.32],
      lineHeight: 1.4,
    });
  }

  bullet(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const style = this.style;
    const size = style.bodySize;
    const font = bodyFont(style);
    const indent = style.bulletIndent;
    const lineHeight = style.lineHeight * size;
    const lines = wrapText(clean, { size, font, maxWidth: this.contentWidth - indent });

    this.ensure(lineHeight * Math.min(2, lines.length));
    lines.forEach((line, index) => {
      this.ensure(lineHeight);
      if (index === 0) {
        this.drawText('-', style.margin + 2, this.y, font, size, this.accent);
      }
      this.drawText(line, style.margin + indent, this.y, font, size);
      this.y += lineHeight;
    });
  }

  tags(values: string[]) {
    if (!values.length) return;
    this.paragraph(values.join('  ·  '));
  }

  contact(items: { value: string; href?: string }[]) {
    if (!items.length) return;
    const style = this.style;
    const size = style.contactSize;
    const font = bodyFont(style);
    const gap = style.contactGap;
    const lineHeight = size * 1.55;
    const prepared: ContactItem[] = items.map((item) => ({
      ...item,
      width: measure(item.value, size, font),
    }));

    const lines: ContactItem[][] = [];
    let line: ContactItem[] = [];
    let lineWidth = 0;

    const flush = () => {
      if (line.length) lines.push(line);
      line = [];
      lineWidth = 0;
    };

    for (const item of prepared) {
      if (item.width > this.contentWidth) {
        flush();
        const chunks = splitLongToken(item.value, size, font, this.contentWidth);
        chunks.forEach((chunk, index) => {
          const chunkItem: ContactItem = {
            value: chunk,
            href: item.href,
            width: measure(chunk, size, font),
          };
          if (index === chunks.length - 1) {
            line = [chunkItem];
            lineWidth = chunkItem.width;
          } else {
            lines.push([chunkItem]);
          }
        });
        continue;
      }

      const addition = line.length ? gap + item.width : item.width;
      if (line.length && lineWidth + addition > this.contentWidth) {
        flush();
      }
      line.push(item);
      lineWidth += line.length === 1 ? item.width : gap + item.width;
    }
    flush();

    for (const contactLine of lines) {
      this.ensure(lineHeight);
      const total =
        contactLine.reduce((sum, item) => sum + item.width, 0) +
        gap * Math.max(0, contactLine.length - 1);
      let x =
        style.contactAlign === 'center'
          ? (PAGE_WIDTH - total) / 2
          : style.contactAlign === 'right'
            ? PAGE_WIDTH - style.margin - total
            : style.margin;

      contactLine.forEach((item, index) => {
        this.drawText(item.value, x, this.y, font, size, [0.36, 0.36, 0.32]);
        if (item.href) this.addLink(x, this.y, item.width, size, item.href);
        x += item.width;
        if (index < contactLine.length - 1) {
          this.drawText('·', x + gap / 2 - 2, this.y, font, size, [0.6, 0.6, 0.55]);
          x += gap;
        }
      });
      this.y += lineHeight;
    }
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

function estimateEntryHeight(entry: ResumeEntry, style: ResumeTemplateStyle): number {
  const titleFont = boldFont(style);
  const bodySize = style.bodySize;
  const meta = [entry.location, entry.date].filter(Boolean).join(' · ');
  const metaWidth = meta ? measure(meta, style.metaSize, bodyFont(style)) : 0;
  const titleWidth =
    metaWidth <= (PAGE_WIDTH - style.margin * 2) * 0.55
      ? PAGE_WIDTH - style.margin * 2 - metaWidth - 14
      : PAGE_WIDTH - style.margin * 2;

  let height = 0;
  height +=
    wrapText(entry.title || entry.subtitle, {
      size: style.entryTitleSize,
      font: titleFont,
      maxWidth: Math.max(80, titleWidth),
    }).length * style.entryTitleSize * style.entryLineHeight;
  if (!entry.title && entry.subtitle) {
    // Subtitle already used as the title line.
  } else if (entry.subtitle) {
    height +=
      wrapText(entry.subtitle, {
        size: style.subtitleSize,
        font: italicFont(style),
        maxWidth: PAGE_WIDTH - style.margin * 2,
      }).length * style.subtitleSize * 1.4;
  }
  if (entry.summary) {
    height +=
      wrapText(entry.summary, {
        size: bodySize,
        font: bodyFont(style),
        maxWidth: PAGE_WIDTH - style.margin * 2,
      }).length * bodySize * style.lineHeight;
  }
  for (const bullet of entry.bullets) {
    height +=
      wrapText(bullet, {
        size: bodySize,
        font: bodyFont(style),
        maxWidth: PAGE_WIDTH - style.margin * 2 - style.bulletIndent,
      }).length * bodySize * style.lineHeight;
  }
  if (entry.url) height += style.metaSize * 1.4;
  return height;
}

function renderEntry(layout: ResumeLayout, entry: ResumeEntry) {
  if (!entry.title && !entry.subtitle && !entry.summary && entry.bullets.length === 0) return;
  const estimated = estimateEntryHeight(entry, layout.style);
  const pageCapacity = PAGE_HEIGHT - layout.style.margin * 2;
  // Short entries are never split. Very long ones may continue on the next page.
  layout.ensure(Math.min(estimated + 4, pageCapacity * 0.55));

  const meta = [entry.location, entry.date].filter(Boolean).join(' · ');
  layout.titleLine(entry.title || entry.subtitle, meta);
  if (entry.title && entry.subtitle) layout.subtitle(entry.subtitle);
  if (entry.summary) layout.paragraph(entry.summary);
  for (const bullet of entry.bullets) layout.bullet(bullet);
  if (entry.url) {
    layout.paragraph(entry.url.replace(/^https?:\/\//i, ''), {
      size: layout.style.metaSize,
      link: href(entry.url),
      color: layout.accent,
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

function renderDocument(document: ResumeDocument, style: ResumeTemplateStyle): ResumeLayout {
  const layout = new ResumeLayout(style);
  const contact = document.contact;
  const centered = style.headerLayout === 'centered';

  layout.paragraph(contact.fullName || 'Resume', {
    font: nameFont(style),
    size: style.nameSize,
    lineHeight: 1.05,
    align: centered ? 'center' : 'left',
  });

  if (contact.headline) {
    layout.paragraph(contact.headline, {
      size: style.headlineSize,
      color: [0.36, 0.36, 0.32],
      lineHeight: 1.5,
      align: centered ? 'center' : 'left',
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
    layout.advance(3);
    layout.contact(contactItems);
  }

  layout.advance(8);
  if (style.headerRule) layout.rule(layout.y, [0.82, 0.81, 0.76], 0.6);
  layout.advance(7);

  for (const section of document.sections) renderSection(layout, section);
  layout.trimTrailingEmptyPages();
  return layout;
}

/* -------------------------------------------------------------------------- */
/* PDF file assembly                                                          */
/* -------------------------------------------------------------------------- */

export function countResumePdfPages(document: ResumeDocument, templateId: TemplateId): number {
  const layout = renderDocument(document, resumeTemplateStyle(templateId));
  return layout.pages.length;
}

export function buildResumePdf(document: ResumeDocument, templateId: TemplateId): Uint8Array {
  const style = resumeTemplateStyle(templateId);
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

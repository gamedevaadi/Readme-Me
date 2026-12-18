import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { LinkedInExtraction } from './linkedinDates';
import {
  LinkedInPdfError,
  parseLinkedInPdfPages,
  type PdfPageText,
  type PdfTextItem,
} from './linkedinPdfParser';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 30;

interface RawTextItem {
  str?: unknown;
  transform?: unknown;
  width?: unknown;
  height?: unknown;
}

function isPdf(bytes: Uint8Array): boolean {
  const header = String.fromCharCode(...bytes.slice(0, 5));
  return header === '%PDF-';
}

/**
 * Reads a LinkedIn "Save to PDF" profile entirely in the browser. The file is
 * never uploaded anywhere; only the text positions needed for the editable
 * preview leave this module.
 */
export async function extractLinkedInPdf(buffer: ArrayBuffer): Promise<LinkedInExtraction> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) {
    throw new LinkedInPdfError('That PDF is empty. Choose the PDF you saved from LinkedIn and try again.');
  }
  if (bytes.length > MAX_PDF_BYTES) {
    throw new LinkedInPdfError('That PDF is larger than 10 MB. A LinkedIn profile PDF is usually much smaller — check you picked the right file.');
  }
  if (!isPdf(bytes)) {
    throw new LinkedInPdfError("That file isn't a PDF. In LinkedIn, open your profile → More → Save to PDF, then upload that file.");
  }

  // pdf.js v6 always runs parsing in a worker and no longer evaluates embedded
  // scripts, so no eval-related options are needed here.
  const task = pdfjs.getDocument({ data: bytes });
  try {
    const document = await task.promise;
    if (document.numPages > MAX_PAGES) {
      throw new LinkedInPdfError(
        `That PDF has ${document.numPages} pages, which is more than we can review at once. Upload the LinkedIn profile PDF, or enter your details manually.`,
      );
    }

    const pages: PdfPageText[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const raw of content.items) {
        const item = raw as RawTextItem;
        if (typeof item.str !== 'string' || !Array.isArray(item.transform)) continue;
        const x = Number(item.transform[4]);
        const y = Number(item.transform[5]);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        items.push({
          str: item.str,
          x,
          y,
          width: typeof item.width === 'number' ? item.width : 0,
          height: typeof item.height === 'number' && item.height > 0 ? item.height : 10,
        });
      }
      pages.push({ width: viewport.width, height: viewport.height, items });
    }

    return parseLinkedInPdfPages(pages);
  } catch (error) {
    if (error instanceof LinkedInPdfError) throw error;
    const name = (error as { name?: string } | null)?.name ?? '';
    if (name === 'PasswordException') {
      throw new LinkedInPdfError(
        'That PDF is password-protected. Remove the password before uploading it, or enter your details manually.',
      );
    }
    if (name === 'InvalidPDFException') {
      throw new LinkedInPdfError(
        "That PDF couldn't be opened — it may be damaged or incomplete. Export it from LinkedIn again and retry.",
      );
    }
    throw new LinkedInPdfError(
      "We couldn't read that PDF. Make sure it's a LinkedIn profile saved as PDF — or enter your details manually.",
    );
  } finally {
    // Destroying the loading task tears down the document, transport and worker.
    await task.destroy().catch(() => undefined);
  }
}

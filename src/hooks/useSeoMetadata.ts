import { useEffect } from 'react';

interface SeoMetadata {
  title: string;
  description: string;
  image?: string;
  url?: string;
  type?: 'website' | 'profile';
}

function metaElement(attribute: 'name' | 'property', key: string): HTMLMetaElement {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  return element;
}

/**
 * Sets the document title and social/search metadata for a public page, then
 * restores the previous values when the page unmounts.
 */
export function useSeoMetadata({ title, description, image, url, type = 'profile' }: SeoMetadata) {
  useEffect(() => {
    const previousTitle = document.title;
    const entries: { element: HTMLMetaElement; previous: string | null; created: boolean }[] = [];

    const setMeta = (attribute: 'name' | 'property', key: string, content: string) => {
      const existing = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
      );
      const created = !existing;
      const element = existing ?? metaElement(attribute, key);
      entries.push({
        element,
        previous: existing ? existing.getAttribute('content') : null,
        created,
      });
      element.setAttribute('content', content);
    };

    document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', type);
    if (image) setMeta('property', 'og:image', image);
    if (url) setMeta('property', 'og:url', url);
    setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    if (image) setMeta('name', 'twitter:image', image);

    let canonical: HTMLLinkElement | null = null;
    let previousCanonical: string | null = null;
    if (url) {
      canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      previousCanonical = canonical.getAttribute('href');
      canonical.setAttribute('href', url);
    }

    return () => {
      document.title = previousTitle;
      for (const entry of entries.reverse()) {
        if (entry.created) entry.element.remove();
        else if (entry.previous !== null) entry.element.setAttribute('content', entry.previous);
      }
      if (canonical) {
        if (previousCanonical) canonical.setAttribute('href', previousCanonical);
        else canonical.remove();
      }
    };
  }, [title, description, image, url, type]);
}

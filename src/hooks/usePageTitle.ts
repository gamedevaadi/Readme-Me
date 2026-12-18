import { useEffect } from 'react';
import { SITE_TITLE } from '../content/infoPages';

/** Sets document.title for the current page; pass nothing for the site default. */
export function usePageTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} — Career Profile` : SITE_TITLE;
  }, [title]);
}

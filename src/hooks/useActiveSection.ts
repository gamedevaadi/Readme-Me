import { useEffect, useState } from 'react';

/**
 * Tracks which landing-page section is currently in the reading band so the
 * header can mark the matching link with aria-current. Pass a module-level
 * constant array so the effect is not re-subscribed on every render.
 */
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') {
      setActive(null);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible) {
          setActive(visible.target.id);
        }
      },
      { rootMargin: '-32% 0px -55% 0px', threshold: [0, 0.15, 0.5] },
    );

    sections.forEach((section) => observer.observe(section));

    const clearNearTop = () => {
      if (window.scrollY < 220) {
        setActive(null);
      }
    };

    clearNearTop();
    window.addEventListener('scroll', clearNearTop, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', clearNearTop);
    };
  }, [ids]);

  return active;
}

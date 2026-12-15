import { useEffect } from 'react';

/**
 * Observes elements matching `selector` inside `rootRef` (or document) and applies `visibleClass`
 * when scrolled into view. Honors prefers-reduced-motion.
 */
export function useScrollReveal({
  selector = '.reveal',
  visibleClass = 'is-visible',
  threshold = 0.08,
  rootMargin = '0px 0px -30px 0px',
  enabled = true,
  deps = [],
} = {}) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    const elements = Array.from(document.querySelectorAll(selector));
    if (elements.length === 0) return undefined;

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add(visibleClass));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add(visibleClass);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold, rootMargin }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selector, visibleClass, threshold, rootMargin, enabled, ...deps]);
}

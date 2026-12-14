import { useEffect, type RefObject } from 'react';

/**
 * Installs a roving-tabindex keyboard fallback for role="toolbar" or role="tablist"
 * containers ONLY when native focusgroup is unsupported.
 */
export function useRovingFocusFallback(
  containerRef: RefObject<HTMLElement | null>,
  itemSelector: string,
  activeSelector?: string,
) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if ('focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(el.querySelectorAll<HTMLElement>(itemSelector)).filter(
        (node) => !node.hasAttribute('hidden') && node.offsetParent !== null,
      );

    const syncTabIndices = (preferred?: HTMLElement | null) => {
      const items = getItems();
      if (!items.length) return;
      let target = preferred && items.includes(preferred) ? preferred : null;
      if (!target && activeSelector) {
        target = items.find((item) => item.matches(activeSelector)) ?? null;
      }
      if (!target) {
        target = items.find((item) => item.tabIndex === 0) ?? items[0];
      }
      for (const item of items) {
        item.tabIndex = item === target ? 0 : -1;
      }
    };

    syncTabIndices();

    const onFocusIn = (e: FocusEvent) => {
      const items = getItems();
      const target = e.target as HTMLElement | null;
      if (target && items.includes(target)) {
        syncTabIndices(target);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const items = getItems();
      if (!items.length) return;
      const current = items.indexOf(document.activeElement as HTMLElement);
      if (current === -1) return;

      const rtl = getComputedStyle(el).direction === 'rtl';
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (current + (rtl ? -1 : 1) + items.length) % items.length;
      else if (e.key === 'ArrowLeft') nextIdx = (current + (rtl ? 1 : -1) + items.length) % items.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const nextItem = items[nextIdx];
        syncTabIndices(nextItem);
        nextItem.focus();
      }
    };

    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('keydown', onKeyDown);
    return () => {
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('keydown', onKeyDown);
    };
  }, [containerRef, itemSelector, activeSelector]);
}

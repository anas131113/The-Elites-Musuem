// Keyboard navigation: ← → between stations, Enter to open, Escape to come
// back to the table. Ignored while typing, and when `enabled` is false
// (prop `captureKeys`, or a dialog has the focus).

import { useEffect, useRef } from 'react';

const isTyping = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

/** Enter only acts when no control has the focus (a focused button handles its own Enter). */
const nothingFocused = () => {
  const el = document.activeElement;
  return !el || el === document.body || el.tagName === 'CANVAS';
};

export function useRoomKeys({ enabled, onPrev, onNext, onEnter, onEscape, onAny }) {
  const handlers = useRef({});
  handlers.current = { onPrev, onNext, onEnter, onEscape, onAny };

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      const h = handlers.current;
      let handled = true;
      if (e.key === 'ArrowRight') h.onNext?.();
      else if (e.key === 'ArrowLeft') h.onPrev?.();
      else if (e.key === 'Escape') h.onEscape?.();
      else if (e.key === 'Enter' && nothingFocused()) h.onEnter?.();
      else handled = false;
      h.onAny?.();
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

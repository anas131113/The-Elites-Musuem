import { useEffect, useState } from 'react';
export function usePreferences(external = false) {
  const [prefs, update] = useState(() => {
    const defaults = { flat:false, motion:matchMedia('(prefers-reduced-motion: reduce)').matches, contrast:false, simple:false, scale:1, muted:false, sensitivity:1, quality:"auto" };
    try {
      const saved = JSON.parse(localStorage.getItem('nexus-accessibility')) ?? {};
      for (const key of Object.keys(defaults)) {
        if (typeof saved[key] === typeof defaults[key]) defaults[key] = saved[key];
      }
      if (![1,1.15,1.3].includes(defaults.scale)) defaults.scale = 1;
      if (!['auto','standard','low'].includes(defaults.quality)) defaults.quality='auto';
      if (!Number.isFinite(defaults.sensitivity) || defaults.sensitivity<.4 || defaults.sensitivity>2) defaults.sensitivity=1;
    } catch { /* Storage can be disabled. */ }
    return defaults;
  });
  useEffect(() => { if (external) return;
    const root = document.documentElement;
    const previous={size:root.style.fontSize,contrast:root.classList.contains('high-contrast'),motion:root.classList.contains('reduced-motion')};
    root.style.fontSize = (prefs.scale * 100) + '%';
    root.classList.toggle('high-contrast', prefs.contrast);
    root.classList.toggle('reduced-motion', prefs.motion);
    try { localStorage.setItem('nexus-accessibility', JSON.stringify(prefs)); }
    catch { /* Preferences remain available for the visit. */ }
    return () => {
      root.style.fontSize=previous.size;
      root.classList.toggle('high-contrast',previous.contrast);
      root.classList.toggle('reduced-motion',previous.motion);
    };
  }, [prefs, external]);
  return [prefs, (key, value) => update(previous => ({ ...previous, [key]: value }))];
}

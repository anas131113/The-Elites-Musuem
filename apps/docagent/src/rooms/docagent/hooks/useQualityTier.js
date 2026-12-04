// Picks a quality tier once at mount. Step 5 will refine it at runtime with
// drei's PerformanceMonitor.

import { useState } from 'react';
import { QUALITY } from '../constants.js';

function detectTier() {
  if (typeof window === 'undefined') return 'medium';
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('quality');
  if (forced && QUALITY[forced]) return forced;

  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  if (coarse || window.innerWidth < 720) return 'low';
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = navigator.deviceMemory ?? 8;
  if (cores <= 4 || memory <= 4) return 'medium';
  return 'high';
}

export function useQualityTier() {
  const [tier] = useState(detectTier);
  return { tier, ...QUALITY[tier] };
}

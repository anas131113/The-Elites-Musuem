// Adapted from portfolio-itom src/context/PerformanceContext.jsx and src/utils/deviceDetect.js.
// Copyright (c) 2026 Tomasz Szmajda. See LICENSE.
export function renderingProfile() {
  const mobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const constrained = (navigator.hardwareConcurrency || 8) <= 4 ||
    (Reflect.get(navigator, 'deviceMemory') || 8) <= 4;
  return { dpr: [1, constrained ? 1 : mobile ? 1.25 : 1.65], antialias: !constrained };
}

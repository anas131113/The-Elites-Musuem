// Plays a station's 3-second demo on the example text when the camera
// reaches it. Changing station (or replaying) cancels everything at once.

import { useEffect, useState } from 'react';
import { TIMINGS } from '../constants.js';
import { STATION_BY_ID } from '../layout.js';
import { planDemo } from '../agents/demo.js';

/**
 * @returns {{stage: object|null, caption: string}}
 */
export function useStationDemo({ view, replay, enabled, reducedMotion }) {
  const [state, setState] = useState({ stage: null, caption: '' });

  useEffect(() => {
    const station = STATION_BY_ID[view];
    if (!enabled || !station) {
      setState({ stage: null, caption: '' });
      return undefined;
    }
    const steps = planDemo(station.id);
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    setState({ stage: null, caption: '' });
    if (reducedMotion) {
      // No animation: the final state of the demo, right away.
      at(0, () => setState({ stage: steps[steps.length - 1]?.stage ?? null, caption: station.sentence }));
    } else {
      const start = TIMINGS.demoDelay * 1000;
      at(start, () => setState((s) => ({ ...s, caption: station.sentence })));
      for (const step of steps) at(start + step.atMs, () => setState((s) => ({ ...s, stage: step.stage })));
    }
    return () => timers.forEach(clearTimeout);
  }, [view, replay, enabled, reducedMotion]);

  return state;
}

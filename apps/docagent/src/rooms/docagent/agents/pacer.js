// Replays agent events at a human pace.
//
// The client may emit events in bursts (instant mock, fast backend, buffered
// proxy). The pacer queues them and releases them one by one:
//   start → done  at least `minActiveMs` apart
//   done  → next  after the effect duration returned by onDone
// It owns every timer it starts: cancel() stops everything at once.

export function createPacer({ initialDelayMs = 0, minActiveMs, onStart, onDone, onComplete }) {
  const queue = [];
  const timers = new Set();
  let running = false;
  let cancelled = false;
  let finished = false;
  let completed = false;
  let result = null;
  let delay = initialDelayMs;
  let active = null; // { agent, at }

  const wait = (ms) =>
    new Promise((resolve) => {
      if (ms <= 0) return resolve();
      const id = setTimeout(() => {
        timers.delete(id);
        resolve();
      }, ms);
      timers.add(id);
    });

  async function pump() {
    if (running || cancelled) return;
    running = true;
    if (delay > 0) {
      await wait(delay);
      delay = 0;
      if (cancelled) return;
    }
    while (!cancelled && queue.length) {
      const event = queue.shift();
      if (event.type === 'start') {
        active = { agent: event.agent, at: performance.now() };
        onStart(event);
      } else if (event.type === 'done') {
        if (active?.agent !== event.agent) {
          // A backend may skip "start": show the agent working anyway.
          active = { agent: event.agent, at: performance.now() };
          onStart({ type: 'start', agent: event.agent, index: event.index });
        }
        await wait(active.at + minActiveMs - performance.now());
        if (cancelled) return;
        active = null;
        const effectMs = onDone(event) ?? 0;
        await wait(effectMs);
      }
    }
    running = false;
    if (!cancelled && finished && !queue.length && !completed) {
      completed = true;
      onComplete(result);
    }
  }

  return {
    push(event) {
      if (cancelled || finished) return;
      queue.push(event);
      pump();
    },
    finish(finalResult) {
      if (cancelled || finished) return;
      finished = true;
      result = finalResult;
      pump();
    },
    /** Schedules a callback that cancel() also clears. */
    schedule(fn, ms) {
      if (cancelled) return;
      const id = setTimeout(() => {
        timers.delete(id);
        if (!cancelled) fn();
      }, Math.max(0, ms));
      timers.add(id);
    },
    cancel() {
      cancelled = true;
      queue.length = 0;
      for (const id of timers) clearTimeout(id);
      timers.clear();
    },
  };
}

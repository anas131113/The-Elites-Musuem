// Text edits shared by the agents (mock or backend) and the scene effects.
//
// An edit replaces text[start, end) of the agent's INPUT text by `after`.
// `before` must equal text.slice(start, end): edits that do not match are
// dropped, so a slightly wrong backend offset can never corrupt the text.

/** @typedef {{start: number, end: number, before: string, after: string, rule?: string}} TextEdit */

/** Sorted, valid, non-overlapping edits. */
export function normalizeEdits(text, edits = []) {
  const valid = edits
    .filter(
      (e) =>
        e &&
        Number.isInteger(e.start) &&
        Number.isInteger(e.end) &&
        e.start >= 0 &&
        e.end >= e.start &&
        e.end <= text.length &&
        typeof e.after === 'string' &&
        text.slice(e.start, e.end) === (e.before ?? text.slice(e.start, e.end)),
    )
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const out = [];
  let cursor = -1;
  for (const e of valid) {
    if (e.start < cursor || (e.start === cursor && e.start === e.end)) continue;
    out.push({ ...e, before: text.slice(e.start, e.end) });
    cursor = e.end;
  }
  return out;
}

/**
 * Applies edits to `text`.
 * @returns {{text: string, edits: TextEdit[], spans: Array<[number, number]>}}
 *          `spans` are the replaced ranges in the OUTPUT text.
 */
export function applyEdits(text, edits) {
  const sorted = normalizeEdits(text, edits);
  let out = '';
  let cursor = 0;
  let delta = 0;
  const spans = [];
  for (const e of sorted) {
    out += text.slice(cursor, e.start) + e.after;
    const start = e.start + delta;
    spans.push([start, start + e.after.length]);
    delta += e.after.length - (e.end - e.start);
    cursor = e.end;
  }
  out += text.slice(cursor);
  return { text: out, edits: sorted, spans };
}

/** Fallback when no edit list is available: one span covering the changed middle. */
export function diffSpan(a, b) {
  if (a === b) return [];
  let p = 0;
  const max = Math.min(a.length, b.length);
  while (p < max && a[p] === b[p]) p++;
  let s = 0;
  while (s < max - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return [[p, Math.max(p, b.length - s)]];
}

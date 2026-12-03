// What the text does when an agent finishes: a short list of timed "stage"
// updates consumed by TextParticles.
//
// Stage = { text, marks, reborn }
//   text    the text shown as particles
//   marks   { items: [[start, end, kind]], color, durationS, id } or null
//           kinds: 1 flaw (shimmer), 2 contradiction (red blink + push),
//                  3 highlight (wave), 4 repaired (fading glow), 5 beacon
//   boxes   optional [{label, value}]: the « Range » boxes
//   dim     optional: the sheet fades (the « Résume » card takes over)
//   reborn  [[start, end]] ranges of `text` whose glyphs re-condense from sparks

import { AGENT_TIMINGS } from '../constants.js';
import { AGENT_BY_ID } from './agentDefs.js';
import { applyEdits, diffSpan } from './textEdits.js';

export const MARK = Object.freeze({ FLAW: 1, CONFLICT: 2, HIGHLIGHT: 3, REPAIRED: 4, BEACON: 5 });

let markId = 0;
export const makeMarks = (items, color, durationS) => ({ items, color, durationS, id: ++markId });

/** Makes zero-width ranges (insertions) visible: 1 char on each side. */
const visible = ([s, e]) => (e > s ? [s, e] : [Math.max(0, s - 1), s + 1]);

/** New text + changed ranges in it, trusting `output.text` over the edit list. */
function nextText(current, output) {
  if (typeof output?.text !== 'string' || output.text === current) return null;
  const applied = applyEdits(current, output.edits ?? []);
  const spans = applied.text === output.text ? applied.spans : diffSpan(current, output.text);
  return { text: output.text, spans: spans.map(visible) };
}

/**
 * @param {string} agentId
 * @param {object} output   the agent's JSON (schemas.js)
 * @param {string} current  text currently shown = the agent's input
 * @returns {{ steps: Array<{atMs: number, stage: object}>, durationMs: number, text: string }}
 */
export function planEffect(agentId, output, current) {
  const T = AGENT_TIMINGS;
  const color = AGENT_BY_ID[agentId]?.color ?? '#ffffff';
  const steps = [];
  const change = nextText(current, output);
  const all = [[0, current.length, MARK.HIGHLIGHT]];
  let durationMs = T.highlight * 1000;

  /** Flaws first, then the repaired text with a glow on what changed. */
  const markThenRepair = (items) => {
    steps.push({ atMs: 0, stage: { text: current, marks: makeMarks(items, color, T.mark), reborn: null } });
    if (change) {
      steps.push({
        atMs: T.mark * 1000,
        stage: {
          text: change.text,
          reborn: change.spans,
          marks: makeMarks(change.spans.map(([s, e]) => [s, e, MARK.REPAIRED]), color, T.repairGlow),
        },
      });
      durationMs = (T.mark + T.repairGlow) * 1000;
    } else {
      durationMs = T.mark * 1000 + 300;
    }
  };

  switch (agentId) {
    case 'analyste': {
      const items = [
        ...(output.entities ?? []).map((e) => [e.start, e.end, MARK.BEACON]),
        ...(output.issues ?? []).map((e) => [e.start, e.end, MARK.FLAW]),
      ];
      steps.push({ atMs: 0, stage: { text: current, marks: makeMarks(items.length ? items : all, color, T.highlight), reborn: null } });
      break;
    }
    case 'correcteur': {
      const items = (output.edits ?? []).map((e) => [...visible([e.start, e.end]), MARK.FLAW]);
      markThenRepair(items.length ? items : all);
      break;
    }
    case 'verificateur': {
      const items = (output.alerts ?? []).flatMap((a) => a.spans.map((s) => [s.start, s.end, MARK.CONFLICT]));
      markThenRepair(items.length ? items : all);
      break;
    }
    case 'organisateur': {
      // Sentence openings glow, then the text re-flows into paragraphs.
      const items = (output.sentences ?? []).map((s) => {
        const word = current.slice(s.start).match(/^\S+/u);
        return [s.start, s.start + (word ? word[0].length : 1), MARK.HIGHLIGHT];
      });
      steps.push({ atMs: 0, stage: { text: current, marks: makeMarks(items.length ? items : all, color, T.mark), reborn: null } });
      if (change) {
        steps.push({
          atMs: T.mark * 1000,
          stage: { text: change.text, reborn: [[0, change.text.length]], marks: null },
        });
        durationMs = (T.mark + 0.9) * 1000;
      }
      break;
    }
    default: {
      // Rédacteur (and any future agent): a wave over the whole text.
      steps.push({ atMs: 0, stage: { text: current, marks: makeMarks(all, color, T.highlight), reborn: null } });
      if (change) {
        steps.push({
          atMs: 700,
          stage: {
            text: change.text,
            reborn: change.spans,
            marks: makeMarks(change.spans.map(([s, e]) => [s, e, MARK.REPAIRED]), color, T.repairGlow),
          },
        });
        durationMs = Math.max(durationMs, 700 + T.repairGlow * 1000);
      }
    }
  }

  return { steps, durationMs, text: change ? change.text : current };
}

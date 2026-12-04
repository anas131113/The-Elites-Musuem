// Station demos: each station shows its agent on the example text, alone and
// in any order. The outputs are computed once, synchronously, by the mock.

import { EXAMPLE_TEXT, TIMINGS } from '../constants.js';
import { MOCK_AGENTS } from './mockAgents.js';
import { buildResult } from './agentClient.js';
import { MARK, makeMarks, planEffect } from './effects.js';
import { AGENT_BY_ID } from './agentDefs.js';

let cache = null;

/** Every agent applied directly to the example text, plus a full run. */
export function exampleOutputs() {
  if (cache) return cache;
  const draft = EXAMPLE_TEXT;
  const analyste = MOCK_AGENTS.analyste(draft);
  const single = {
    analyste,
    correcteur: MOCK_AGENTS.correcteur(draft),
    verificateur: MOCK_AGENTS.verificateur(draft),
    organisateur: MOCK_AGENTS.organisateur(draft, { analyste }),
  };
  // Full pipeline for the « Résume » card.
  const outputs = {};
  let input = draft;
  for (const id of Object.keys(MOCK_AGENTS)) {
    outputs[id] = MOCK_AGENTS[id](input, outputs);
    if (typeof outputs[id].text === 'string') input = outputs[id].text;
  }
  cache = { single, result: buildResult(outputs) };
  return cache;
}

/** The « Range » boxes: who, when, what. */
export function buildBoxes(outputs) {
  const entities = outputs.analyste?.entities ?? [];
  const who = [...new Set(entities.filter((e) => e.type === 'person').map((e) => e.text))];
  const when = [...new Set(entities.filter((e) => e.type === 'date').map((e) => e.text))];
  const what = outputs.organisateur?.title ?? outputs.redacteur?.title ?? '';
  return [
    { label: 'Qui', value: who.join(', ') || '—' },
    { label: 'Quand', value: when.join(' / ') || '—' },
    { label: 'Quoi', value: what || '—' },
  ];
}

/**
 * Timed stage updates for a station demo (≈ 3 s), on the example text.
 * @returns {Array<{atMs: number, stage: object}>}
 */
export function planDemo(stationId) {
  const { single, result } = exampleOutputs();
  const draft = EXAMPLE_TEXT;
  const color = AGENT_BY_ID[stationId]?.color ?? '#ffffff';
  switch (stationId) {
    case 'organisateur': {
      // Key facts glow, then drop into their boxes.
      const items = (single.analyste.entities ?? []).map((e) => [e.start, e.end, MARK.BEACON]);
      return [
        { atMs: 0, stage: { text: draft, marks: makeMarks(items, color, TIMINGS.demo), reborn: null } },
        {
          atMs: 700,
          stage: {
            text: draft,
            marks: makeMarks(items, color, TIMINGS.demo),
            reborn: null,
            boxes: buildBoxes({ analyste: single.analyste, organisateur: single.organisateur }),
          },
        },
      ];
    }
    case 'redacteur':
      return [
        { atMs: 0, stage: { text: draft, marks: makeMarks([[0, draft.length, MARK.HIGHLIGHT]], color, 1.2), reborn: null } },
        { atMs: 900, stage: { text: draft, marks: null, reborn: null, dim: true, card: result } },
      ];
    case 'verificateur': {
      // The contradiction stays visible (blink, push, bolt) before it resolves.
      const plan = planEffect('verificateur', single.verificateur, draft).steps;
      const [flag, repair] = plan;
      if (!flag) return plan;
      flag.stage = { ...flag.stage, marks: makeMarks(flag.stage.marks.items, color, 2.4) };
      return repair ? [flag, { ...repair, atMs: 2300 }] : [flag];
    }
    default:
      return planEffect(stationId, single[stationId], draft).steps;
  }
}

// Pure finite-state machine for the document, used with useReducer.
// Each phase only accepts the events listed in TRANSITIONS; anything else is
// ignored, so a late callback can never corrupt the state.
//
// EDITING    the visitor writes, pastes or imports a text
// ANALYZING  the agents stream their results; suggestions appear in the text
// REVIEW     the visitor accepts / refuses each suggestion (undo / redo)

import { EXAMPLE_TEXT, MAX_TEXT_CHARS, MIN_TEXT_CHARS } from '../constants.js';
import { mergeSuggestions } from '../agents/suggestions.js';

export const PHASE = Object.freeze({
  EDITING: 'editing',
  ANALYZING: 'analyzing',
  REVIEW: 'review',
});

const HISTORY_LIMIT = 100;

export function createInitialState(initialText = EXAMPLE_TEXT) {
  return {
    phase: PHASE.EDITING,
    text: (initialText ?? '').slice(0, MAX_TEXT_CHARS), // the document being written
    submitted: '', // the text the agents analysed (suggestion offsets refer to it)
    suggestions: [],
    decisions: {}, // id → { status: 'accepted' | 'rejected', replacement? }
    past: [], // decision snapshots, for undo
    future: [], // for redo
    agentSteps: [], // {type: 'start'|'done', agent, index, output?}[]
    result: null,
    error: null,
    notice: null, // non-blocking information (import truncated…)
  };
}

export const canAnalyze = (text) => {
  const n = text.trim().length;
  return n >= MIN_TEXT_CHARS && n <= MAX_TEXT_CHARS;
};

/** Applies new decisions, recording the previous ones for undo. */
const decide = (s, decisions) => ({
  ...s,
  decisions,
  past: [...s.past, s.decisions].slice(-HISTORY_LIMIT),
  future: [],
});

const TRANSITIONS = {
  [PHASE.EDITING]: {
    SET_TEXT: (s, e) => ({ ...s, text: e.text.slice(0, MAX_TEXT_CHARS), error: null, notice: e.notice ?? null }),
    ANALYZE: (s) =>
      canAnalyze(s.text)
        ? {
            ...s,
            phase: PHASE.ANALYZING,
            submitted: s.text,
            suggestions: [],
            decisions: {},
            past: [],
            future: [],
            agentSteps: [],
            result: null,
            error: null,
            notice: null,
          }
        : s,
    CLEAR_MESSAGES: (s) => ({ ...s, error: null, notice: null }),
  },
  [PHASE.ANALYZING]: {
    AGENT_STEP: (s, e) => ({
      ...s,
      agentSteps: [...s.agentSteps, e.step],
      suggestions: e.suggestions?.length ? mergeSuggestions(s.suggestions, e.suggestions) : s.suggestions,
    }),
    ANALYSIS_DONE: (s, e) => ({ ...s, phase: PHASE.REVIEW, result: e.result ?? null }),
    // The text is untouched: back to editing with a message saying what to do.
    ANALYSIS_ERROR: (s, e) => ({ ...s, phase: PHASE.EDITING, suggestions: [], agentSteps: [], error: e.message }),
    CANCEL: (s) => ({ ...s, phase: PHASE.EDITING, suggestions: [], agentSteps: [] }),
  },
  [PHASE.REVIEW]: {
    DECIDE: (s, e) => {
      const next = { ...s.decisions };
      if (e.status === 'pending') delete next[e.id];
      else next[e.id] = { status: e.status, ...(e.replacement != null ? { replacement: e.replacement } : {}) };
      return decide(s, next);
    },
    DECIDE_ALL: (s, e) => {
      const next = { ...s.decisions };
      let changed = false;
      for (const sug of s.suggestions) {
        if (next[sug.id]) continue;
        // « Tout accepter » only takes what has a replacement; questions stay open.
        if (e.status === 'accepted' && sug.replacement === null) continue;
        next[sug.id] = { status: e.status };
        changed = true;
      }
      return changed ? decide(s, next) : s;
    },
    UNDO: (s) =>
      s.past.length
        ? { ...s, decisions: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.decisions, ...s.future] }
        : s,
    REDO: (s) =>
      s.future.length ? { ...s, decisions: s.future[0], future: s.future.slice(1), past: [...s.past, s.decisions] } : s,
    // Keep writing from the final version (accepted suggestions only).
    EDIT: (s, e) => ({ ...createInitialState(e.text), text: e.text.slice(0, MAX_TEXT_CHARS) }),
  },
};

export function roomReducer(state, event) {
  const handler = TRANSITIONS[state.phase]?.[event.type];
  return handler ? handler(state, event) : state;
}

// Pure finite-state machine for the document, used with useReducer.
// Each phase only accepts the events listed in TRANSITIONS; anything else is
// ignored, so a late callback can never corrupt the state.
//
// The visitor's journey, in order:
// EDITING    1. chooses « Importer un document » or « Écrire un texte »,
//               then writes / reviews the text and « Analyser »
// ANALYZING  2. the text visits the five stations (animation, streamed agents)
// FINISHING     back at the table: the corrected text recomposes
// REVIEW     3. accepts / refuses each correction, 4. downloads, starts again

import { MAX_TEXT_CHARS, MIN_TEXT_CHARS } from '../constants.js';
import { mergeSuggestions } from '../agents/suggestions.js';

export const PHASE = Object.freeze({
  EDITING: 'editing',
  ANALYZING: 'analyzing',
  FINISHING: 'finishing',
  REVIEW: 'review',
});

const HISTORY_LIMIT = 100;

export function createInitialState(initialText = '') {
  return {
    phase: PHASE.EDITING,
    // 'choose': the visitor picks import or writing; 'write': the text field.
    entry: initialText ? 'write' : 'choose',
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
    fileName: null, // imported file, reused for the download
    downloaded: false,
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
    SET_TEXT: (s, e) => ({
      ...s,
      text: e.text.slice(0, MAX_TEXT_CHARS),
      error: null,
      notice: e.notice ?? null,
      fileName: e.fileName !== undefined ? e.fileName : s.fileName,
      entry: e.fileName ? 'write' : s.entry,
    }),
    START_WRITING: (s) => ({ ...s, entry: 'write', error: null, notice: null }),
    // Back to the choice: the page is emptied.
    BACK_TO_CHOICE: () => createInitialState(''),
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
    NOTICE: (s, e) => ({ ...s, notice: e.notice }),
  },
  [PHASE.ANALYZING]: {
    AGENT_STEP: (s, e) => ({
      ...s,
      agentSteps: [...s.agentSteps, e.step],
      suggestions: e.suggestions?.length ? mergeSuggestions(s.suggestions, e.suggestions) : s.suggestions,
    }),
    ANALYSIS_DONE: (s, e) => ({ ...s, phase: PHASE.FINISHING, result: e.result ?? null }),
    // The text is untouched: back to editing with a message saying what to do.
    ANALYSIS_ERROR: (s, e) => ({ ...s, phase: PHASE.EDITING, suggestions: [], agentSteps: [], error: e.message }),
    CANCEL: (s) => ({ ...s, phase: PHASE.EDITING, suggestions: [], agentSteps: [] }),
  },
  [PHASE.FINISHING]: {
    REVEAL: (s) => ({ ...s, phase: PHASE.REVIEW }),
  },
  [PHASE.REVIEW]: {
    DOWNLOADED: (s) => ({ ...s, downloaded: true }),
    // « Corriger un autre texte »: an empty page.
    NEW_TEXT: () => createInitialState(''),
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

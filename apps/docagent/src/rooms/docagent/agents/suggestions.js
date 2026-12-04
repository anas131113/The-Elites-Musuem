// Suggestions: the common format every agent (mock or LLM) produces.
//
//   { id, type, start, end, original, replacement, reason, agent, severity, question? }
//
//   type        correction | reformulation | simplification | incoherence | manque
//   start/end   UTF-16 offsets in the SUBMITTED text (end exclusive)
//   original    must equal text.slice(start, end), otherwise the suggestion is dropped
//   replacement string, or null when nothing can be proposed (a question instead)
//   severity    info | warning | critical
//   question    for « manque »: what to ask the author

import { applyEdits } from './textEdits.js';

export const SUGGESTION_TYPES = {
  correction: { label: 'Correction', plural: 'corrections', icon: '✎', className: 'correction' },
  reformulation: { label: 'Reformulation', plural: 'reformulations', icon: '↻', className: 'reformulation' },
  simplification: { label: 'Simplification', plural: 'simplifications', icon: '⇣', className: 'simplification' },
  incoherence: { label: 'Incohérence', plural: 'incohérences', icon: '⚠', className: 'incoherence' },
  manque: { label: 'Information manquante', plural: 'informations manquantes', icon: '?', className: 'manque' },
};

const PRIORITY = { incoherence: 0, manque: 1, correction: 2, reformulation: 3, simplification: 4 };
const MINOR_RULES = new Set(['espace', 'apostrophe', 'guillemets', 'ponctuation', 'majuscule', 'point final']);

/** Keeps only well-formed suggestions whose `original` matches the text. */
export function validateSuggestions(text, list = []) {
  return list.filter(
    (s) =>
      s &&
      typeof s.id === 'string' &&
      SUGGESTION_TYPES[s.type] &&
      Number.isInteger(s.start) &&
      Number.isInteger(s.end) &&
      s.start >= 0 &&
      s.end >= s.start &&
      s.end <= text.length &&
      text.slice(s.start, s.end) === s.original &&
      (s.replacement === null || typeof s.replacement === 'string'),
  );
}

/** Adds `incoming` to `current`, skipping anything overlapping an existing suggestion. */
export function mergeSuggestions(current, incoming) {
  const out = [...current];
  const sorted = [...incoming].sort((a, b) => PRIORITY[a.type] - PRIORITY[b.type] || a.start - b.start);
  for (const s of sorted) {
    const overlaps = out.some((o) => s.start < o.end && o.start < s.end || (s.start === s.end && s.start === o.start));
    if (!overlaps && !out.some((o) => o.id === s.id)) out.push(s);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Apostrophes and spaces normalised: « l'eau » and « l’eau » are the same text. */
const normalize = (t) => t.replace(/[’‘ʼ`´]/g, "'").replace(/\s+/gu, ' ').trim();
const digits = (t) => (t.match(/\d+/g) ?? []).join(' ');

/**
 * What reaches the visitor, whatever the source (mock or AI backend):
 * - incoherences are never corrections: they stay in the coherence analysis
 *   (the Vérificateur's alerts) and the text is not touched there;
 * - a change that is only typography (apostrophe, spaces) is dropped;
 * - facts are never rewritten: a change of number or date is dropped;
 * - duplicates and overlapping suggestions are dropped (first one wins).
 */
export function cleanSuggestions(list) {
  const out = [];
  for (const s of list) {
    if (s.type === 'incoherence') continue;
    if (s.replacement !== null) {
      if (normalize(s.original) === normalize(s.replacement)) continue;
      if (digits(s.original) !== digits(s.replacement)) continue;
    }
    const clash = out.some(
      (o) => (s.start < o.end && o.start < s.end) || (s.start === o.start && s.end === o.end),
    );
    if (!clash) out.push(s);
  }
  return out;
}

let seq = 0;
const nextId = (agent) => `${agent}-${++seq}`;

/**
 * Suggestions carried by an agent output. A backend sends them ready-made
 * (`output.suggestions`); for the rule-based mock they are derived here from
 * its edits / alerts / issues, all relative to the submitted text.
 */
export function suggestionsFromOutput(agentId, output, text) {
  if (!output) return [];
  if (Array.isArray(output.suggestions)) return cleanSuggestions(validateSuggestions(text, output.suggestions));
  const list = [];
  const edit = (e, type, reason, severity) =>
    list.push({
      id: nextId(agentId),
      type,
      start: e.start,
      end: e.end,
      original: text.slice(e.start, e.end),
      replacement: e.after,
      reason,
      agent: agentId,
      severity,
    });

  if (agentId === 'correcteur' || agentId === 'redacteur') {
    for (const e of output.edits ?? []) {
      if (e.rule === 'paragraphe') continue;
      const minor = MINOR_RULES.has(e.rule);
      edit(e, 'correction', reasonFor(e.rule), minor ? 'info' : 'warning');
    }
  }
  // The Vérificateur's alerts (contradictions) stay in the coherence analysis:
  // they are shown as alerts during the analysis, never as corrections.
  if (agentId === 'analyste') {
    for (const i of output.issues ?? []) {
      if (i.type !== 'missing_surname') continue;
      list.push({
        id: nextId(agentId),
        type: 'manque',
        start: i.start,
        end: i.end,
        original: text.slice(i.start, i.end),
        replacement: null,
        reason: `« ${i.text} » est cité sans nom de famille.`,
        question: `Quel est le nom de famille de ${i.text} ?`,
        agent: agentId,
        severity: 'warning',
      });
    }
  }
  return cleanSuggestions(validateSuggestions(text, list));
}

function reasonFor(rule) {
  switch (rule) {
    case 'accent':
      return 'Accent manquant.';
    case 'participe passé':
      return 'Après « avoir » ou « être », le verbe s’écrit au participe passé (-é).';
    case 'a / à':
      return '« à » (préposition) et non « a » (verbe avoir).';
    case 'on / ont':
      return '« ont » (verbe avoir) et non « on » (pronom).';
    case 'accord au féminin':
      return 'Accord avec un nom féminin.';
    case 'espace':
      return 'Espacement.';
    case 'majuscule':
      return 'Majuscule en début de phrase.';
    case 'apostrophe':
    case 'guillemets':
    case 'ponctuation':
      return 'Typographie française.';
    case 'point final':
      return 'Point final manquant.';
    default:
      return 'Correction proposée.';
  }
}

/** Replacement actually applied for an accepted suggestion (an answer may override it). */
export const acceptedReplacement = (s, d) => (d?.status === 'accepted' ? d.replacement ?? s.replacement : null);

/** Text after applying the ACCEPTED suggestions only. */
export function buildFinalText(text, suggestions, decisions) {
  const edits = [];
  for (const s of suggestions) {
    const after = acceptedReplacement(s, decisions[s.id]);
    if (after !== null) edits.push({ start: s.start, end: s.end, before: s.original, after });
  }
  return applyEdits(text, edits).text;
}

/** « 7 suggestions · 2 alertes · 1 information manquante » (pending only). */
export function countLabel(suggestions, decisions) {
  const pending = suggestions.filter((s) => !decisions[s.id]);
  const alerts = pending.filter((s) => s.type === 'incoherence').length;
  const missing = pending.filter((s) => s.type === 'manque').length;
  const other = pending.length - alerts - missing;
  const parts = [];
  if (other) parts.push(`${other} suggestion${other > 1 ? 's' : ''}`);
  if (alerts) parts.push(`${alerts} alerte${alerts > 1 ? 's' : ''}`);
  if (missing) parts.push(`${missing} information${missing > 1 ? 's' : ''} manquante${missing > 1 ? 's' : ''}`);
  return parts.join(' · ') || 'Tout est traité';
}

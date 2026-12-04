// ═══════════════════════════════════════════════════════════════════════════
// DocAgent — backend contract (for the backend implementation)
// ═══════════════════════════════════════════════════════════════════════════
//
// REQUEST
//   POST <endpoint>
//   Content-Type: application/json
//   Accept: application/x-ndjson
//   { "text": "<the visitor's memory, 20–2000 characters>" }
//
// RESPONSE (200, streamed)
//   Content-Type: application/x-ndjson
//   One JSON object per line ("\n"-separated), flushed as soon as available:
//
//   {"type":"start","agent":"analyste","index":0}
//   {"type":"done","agent":"analyste","index":0,"output":{ …AnalysteOutput… }}
//   {"type":"start","agent":"correcteur","index":1}
//   {"type":"done","agent":"correcteur","index":1,"output":{ …CorrecteurOutput… }}
//   … verificateur (2), organisateur (3), redacteur (4) …
//   {"type":"result","result":{ …DocAgentResult… }}
//
//   On failure at any point, send one line then close the stream:
//   {"type":"error","message":"<message in French, shown to the visitor>"}
//
// RULES
//   - Agents report in this order: analyste → correcteur → verificateur →
//     organisateur → redacteur. Every agent works on the SUBMITTED text and
//     returns `suggestions` in the common format (SHAPES.suggestion): the
//     visitor accepts or refuses each one; the final text is built from the
//     accepted ones only.
//   - Offsets (`start`, `end`) are UTF-16 code-unit indices (JavaScript
//     string indices) in the agent's INPUT text; `end` is exclusive.
//   - Every edit must satisfy input.slice(start, end) === before. Edits that
//     do not are ignored by the front-end (the text is never corrupted).
//   - `summary`: short French result (≤ 70 chars), read aloud to screen
//     reader users. Prefix a problem with "Alerte : ".
//   - `headline` (optional, every agent): the ~5-word subtitle shown in the
//     room while the agent's effect plays ("9 fautes corrigées"). When absent,
//     the front-end derives it from the other fields.
//   - The client gives up after 60 s without completion.
//
// CORRECTION AGENT — instructions to put in its prompt (the front-end also
// enforces them: see cleanSuggestions in suggestions.js)
//   « Signale uniquement les vraies fautes : orthographe, accents, accords,
//     grammaire. N'invente rien et ne propose aucun changement de style.
//     Interdit : la typographie (apostrophe droite ' ↔ courbe ’, espaces,
//     espaces insécables, guillemets) et la ponctuation qui n'est pas fautive.
//     Ne modifie jamais les faits : dates, noms propres, chiffres, quantités.
//     Les contradictions ne sont pas des fautes : laisse-les au Vérificateur. »
//   - Each suggestion covers the misspelled word only (« invanté » → « inventé »).
//   - The Vérificateur's contradictions are ALERTS, never suggestions: the
//     front-end drops any `incoherence` suggestion and never changes the text
//     there.
//
// The front-end validates every line with validateEvent() below: a malformed
// event aborts the restoration with a clear message (no partial state).
// ═══════════════════════════════════════════════════════════════════════════

import { AGENT_IDS } from './agentDefs.js';

// Field types: 'string', 'number', 'string|null', 'object', '<type>[]',
// plus the named shapes below. A trailing '?' marks an optional field.
export const SHAPES = {
  edit: { start: 'number', end: 'number', before: 'string', after: 'string', 'rule?': 'string' },
  span: { start: 'number', end: 'number', 'text?': 'string' },
  entity: { type: 'string', text: 'string', start: 'number', end: 'number' },
  issue: { type: 'string', text: 'string', start: 'number', end: 'number', message: 'string' },
  alert: { type: 'string', message: 'string', spans: 'span[]', 'resolution?': 'edit|null' },
  // The common format shown in the document (see agents/suggestions.js).
  suggestion: {
    id: 'string',
    type: 'string', // correction | reformulation | simplification | incoherence | manque
    start: 'number',
    end: 'number',
    original: 'string', // === submitted text.slice(start, end)
    replacement: 'string|null',
    reason: 'string',
    agent: 'string',
    severity: 'string', // info | warning | critical
    'question?': 'string', // « manque »: the question to ask the author
  },
};

export const AGENT_OUTPUT_SCHEMAS = {
  /** Finds dates, people and missing information. Does not change the text. */
  analyste: {
    summary: 'string',
    'headline?': 'string',
    'suggestions?': 'suggestion[]', // offsets in the SUBMITTED text
    stats: 'object', // { sentences: number, words: number, characters: number }
    entities: 'entity[]', // type: "date" | "person" | "place" | "organisation"
    issues: 'issue[]', // type: "missing_surname" | "missing_date" | "vague"
  },
  /** Spelling and grammar. */
  correcteur: {
    'headline?': 'string',
    'suggestions?': 'suggestion[]', // offsets in the SUBMITTED text
    summary: 'string', // "9 corrections" | "Aucune faute détectée"
    count: 'number', // === edits.length
    edits: 'edit[]', // rule: "accent" | "participe passé" | "a / à" | "accord au féminin" | …
    text: 'string', // input with all edits applied
  },
  /** Contradictions (dates, quantities). Flags them; never rewrites the text. */
  verificateur: {
    'headline?': 'string',
    'suggestions?': 'suggestion[]', // offsets in the SUBMITTED text
    summary: 'string', // "Alerte : date incohérente 2029/2031" | "Aucune contradiction détectée"
    alerts: 'alert[]', // type: "date_conflict" | "quantity_conflict" | …
    edits: 'edit[]', // always empty: a contradiction is left to the author
    text: 'string',
  },
  /** Structure: paragraphs and title. Should only move whitespace. */
  organisateur: {
    'headline?': 'string',
    'suggestions?': 'suggestion[]', // offsets in the SUBMITTED text
    summary: 'string',
    title: 'string', // ≤ 60 chars, no final period
    sentences: 'span[]', // sentence ranges in the input text
    paragraphs: 'string[]', // === text.split("\n")
    edits: 'edit[]',
    text: 'string', // paragraphs separated by a single "\n"
  },
  /** Final wording and typography. Its `text` is the restored memory. */
  redacteur: {
    'headline?': 'string',
    'suggestions?': 'suggestion[]', // offsets in the SUBMITTED text
    summary: 'string',
    title: 'string',
    abstract: 'string', // 1–2 sentences, ≤ 170 chars, shown on the memory card
    edits: 'edit[]',
    notes: 'string[]', // what the visitor should still check or complete
    text: 'string',
  },
};

/** Final event payload. */
export const RESULT_SCHEMA = {
  restoredText: 'string', // === redacteur.text
  title: 'string',
  'abstract?': 'string',
  notes: 'string[]',
  'agents?': 'object', // { analyste: AnalysteOutput, …, redacteur: RedacteurOutput }
};

// ─── Examples (real mock output for the room's example text) ───────────────
export const EXAMPLE_OUTPUTS = {
  analyste: {
    summary: '4 phrases · 2 dates · nom de famille manquant : Amina',
    stats: { sentences: 4, words: 61, characters: 357 },
    entities: [
      { type: 'date', text: '2029', start: 3, end: 7 },
      { type: 'person', text: 'Amina', start: 9, end: 14 },
      { type: 'date', text: '2031', start: 220, end: 224 },
    ],
    issues: [
      { type: 'missing_surname', text: 'Amina', start: 9, end: 14, message: '« Amina » est cité sans nom de famille.' },
    ],
  },
  correcteur: {
    summary: '9 corrections',
    count: 9,
    edits: [
      { start: 17, end: 23, before: 'lancer', after: 'lancé', rule: 'participe passé' },
      { start: 65, end: 66, before: 'a', after: 'à', rule: 'a / à' },
      // … 7 more
    ],
    text: 'En 2029, Amina a lancé le premier réseau de dessalement solaire à grande échelle …',
  },
  verificateur: {
    summary: 'Alerte : date incohérente 2029/2031',
    alerts: [
      {
        type: 'date_conflict',
        message: 'Le début (2031) est postérieur au lancement (2029) : à vérifier.',
        spans: [
          { start: 3, end: 7, text: '2029' },
          { start: 220, end: 224, text: '2031' },
        ],
        resolution: null,
      },
    ],
    edits: [],
    text: '… Le projet, commencé en 2031, a été financé par une coopérative de quarante pays. …',
  },
  organisateur: {
    summary: '2 paragraphes · titre : « Amina et le premier réseau de dessalement solaire »',
    title: 'Amina et le premier réseau de dessalement solaire',
    sentences: [
      { start: 0, end: 104 },
      { start: 105, end: 196 },
      // …
    ],
    paragraphs: ['En 2029, Amina a lancé le premier réseau …', 'Tout le monde se souvient de son discours …'],
    edits: [{ start: 277, end: 278, before: ' ', after: '\n', rule: 'paragraphe' }],
    text: 'En 2029, Amina a lancé … quarante pays.\nTout le monde se souvient …',
  },
  redacteur: {
    summary: 'Texte final prêt · 2 points à compléter',
    title: 'Amina et le premier réseau de dessalement solaire',
    edits: [{ start: 161, end: 162, before: "'", after: '’', rule: 'apostrophe' }],
    notes: ['Préciser le nom de famille d’Amina.', 'Confirmer la date retenue (2029).'],
    text: 'En 2029, Amina a lancé … « l’eau est une mémoire partagée ».',
  },
};

// ─── Validation ─────────────────────────────────────────────────────────────

function checkType(value, type, path) {
  if (type.includes('|')) {
    const errors = type.split('|').map((t) => checkType(value, t, path));
    return errors.some((e) => e === null) ? null : errors[0];
  }
  if (type === 'null') return value === null ? null : `${path} doit être null`;
  if (type.endsWith('[]')) {
    if (!Array.isArray(value)) return `${path} doit être une liste`;
    const inner = type.slice(0, -2);
    for (let i = 0; i < value.length; i++) {
      const err = checkType(value[i], inner, `${path}[${i}]`);
      if (err) return err;
    }
    return null;
  }
  if (SHAPES[type]) return checkObject(value, SHAPES[type], path);
  if (type === 'object') return value && typeof value === 'object' && !Array.isArray(value) ? null : `${path} doit être un objet`;
  // eslint-disable-next-line valid-typeof
  return typeof value === type && (type !== 'number' || Number.isFinite(value)) ? null : `${path} doit être de type ${type}`;
}

function checkObject(value, schema, path) {
  if (!value || typeof value !== 'object') return `${path} doit être un objet`;
  for (const [rawKey, type] of Object.entries(schema)) {
    const optional = rawKey.endsWith('?');
    const key = optional ? rawKey.slice(0, -1) : rawKey;
    if (value[key] === undefined) {
      if (optional) continue;
      return `${path}.${key} manquant`;
    }
    const err = checkType(value[key], type, `${path}.${key}`);
    if (err) return err;
  }
  return null;
}

/** @returns {string|null} null when valid, otherwise a short French reason. */
export function validateAgentOutput(agentId, output) {
  const schema = AGENT_OUTPUT_SCHEMAS[agentId];
  if (!schema) return `agent inconnu « ${agentId} »`;
  return checkObject(output, schema, agentId);
}

/** @returns {string|null} */
export function validateEvent(event) {
  if (!event || typeof event !== 'object') return 'événement illisible';
  switch (event.type) {
    case 'start':
    case 'done':
      if (!AGENT_IDS.includes(event.agent)) return `agent inconnu « ${event.agent} »`;
      return event.type === 'done' ? validateAgentOutput(event.agent, event.output) : null;
    case 'result':
      return checkObject(event.result, RESULT_SCHEMA, 'result');
    case 'error':
      return typeof event.message === 'string' ? null : 'message d’erreur manquant';
    default:
      return `type d’événement inconnu « ${event.type} »`;
  }
}

/**
 * DocAgent server pipeline: the teammate's five agents, in her order and in
 * her exact output shapes (apps/docagent/src/rooms/docagent/agents/schemas.js).
 *
 * For each agent:
 *  1. her local rules (mockAgents.js) compute the structural base
 *     (stats, sentences, paragraphs, typography…), always available;
 *  2. with an AI key, the AI does the "intelligent" part on the REDACTED
 *     text (entities, spelling, contradictions, title, abstract, notes);
 *     its answers are re-anchored on the original text by searching the
 *     quoted words (an AI never gets to choose offsets), then merged;
 *  3. the result is validated with her validateAgentOutput(); invalid → one
 *     retry → her local result, flagged source:'local'.
 * Extra fields (allowed by her validator): source 'ai'|'local', model, privacy.
 */
import { MOCK_AGENTS } from '../../apps/docagent/src/rooms/docagent/agents/mockAgents.js';
import { AGENTS } from '../../apps/docagent/src/rooms/docagent/agents/agentDefs.js';
import { validateAgentOutput } from '../../apps/docagent/src/rooms/docagent/agents/schemas.js';
import { applyEdits } from '../../apps/docagent/src/rooms/docagent/agents/textEdits.js';
import { chatJson } from './llm.js';

export const MIN_CHARS = 15;   // = her MIN_TEXT_CHARS
export const MAX_CHARS = 600;  // = her MAX_TEXT_CHARS

const COMMON = `Tu es un agent de DocAgent, l'atelier du conservateur d'un musée d'inventions (2026-2046).
Réponds UNIQUEMENT par un objet JSON valide, en français. Cite les mots EXACTEMENT comme dans le texte.
Les marqueurs [EMAIL], [TÉLÉPHONE], [LIEN], [NOM] remplacent des données personnelles retirées : ne les modifie pas, ne cherche pas à les deviner.`;

const PROMPTS = {
    analyste: `${COMMON}
Rôle : Analyste. Repère les dates, personnes, lieux, organisations et les informations manquantes. Ne modifie pas le texte.
Format : {"summary":"≤70 caractères","entities":[{"type":"date|person|place|organisation","text":"mot exact"}],
"issues":[{"type":"missing_surname|missing_date|vague","text":"mot exact concerné","message":"phrase courte"}]}
Signale "missing_surname" pour une personne citée sans nom de famille, "missing_date" si l'invention n'a pas de date.`,
    correcteur: `${COMMON}
Rôle : Correcteur. Signale uniquement les vraies fautes : orthographe, accents, accords, grammaire. N'invente rien et ne propose aucun changement de style.
Interdit : la typographie (apostrophe droite ' ↔ courbe ’, espaces, espaces insécables, guillemets) et la ponctuation qui n'est pas fautive.
Ne modifie jamais les faits : dates, noms propres, chiffres, quantités. Les contradictions ne sont pas des fautes : laisse-les au Vérificateur.
Chaque correction couvre le mot fautif seulement (« invanté » → « inventé »).
Format : {"summary":"≤70 caractères","edits":[{"before":"mot fautif exact","after":"correction","rule":"accent|participe passé|a / à|accord|orthographe|grammaire"}]}`,
    verificateur: `${COMMON}
Rôle : Vérificateur. Détecte les contradictions de faits (dates, quantités, chronologie) et les dates impossibles pour le musée (après 2046). Ne réécris jamais le texte.
Format : {"summary":"commence par 'Alerte : ' s'il y a un problème, sinon 'Aucune contradiction détectée'","alerts":[{"type":"date_conflict|quantity_conflict|fact_conflict","message":"explication courte","quotes":["mot exact 1","mot exact 2"]}]}`,
    organisateur: `${COMMON}
Rôle : Organisateur. Propose un titre de cartel de musée pour ce texte.
Format : {"title":"≤60 caractères, sans point final"}`,
    redacteur: `${COMMON}
Rôle : Rédacteur. Rédige le résumé du cartel et la liste de ce que le conservateur doit encore vérifier ou compléter.
Format : {"abstract":"1 à 2 phrases, ≤170 caractères","notes":["point à vérifier", "..."]}`,
};

// ---- anchoring AI quotes on the original text --------------------------------

const isWordChar = (c) => !!c && /[\p{L}\p{N}]/u.test(c);

/** First occurrence of `needle` not overlapping `used`, whole words preferred. */
function locate(text, needle, used = []) {
    if (typeof needle !== 'string' || !needle.trim() || needle.includes('[')) return null;
    const hits = [];
    for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
        const end = i + needle.length;
        if (used.some(([a, b]) => i < b && end > a)) continue;
        const whole = !isWordChar(text[i - 1]) && !isWordChar(text[end]);
        hits.push({ start: i, end, whole });
    }
    return hits.find((h) => h.whole) || hits[0] || null;
}

const clip = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
const TYPO_ONLY = /^[\s'’"«»“”\u00a0\u202f.,;:!?-]*$/;

// ---- per-agent merge of AI answer into her local output ------------------------

const MERGE = {
    analyste(ai, base, text) {
        const used = [];
        const entities = [];
        for (const e of Array.isArray(ai.entities) ? ai.entities : []) {
            if (!['date', 'person', 'place', 'organisation'].includes(e?.type)) continue;
            const at = locate(text, e.text, used);
            if (!at) continue;
            used.push([at.start, at.end]);
            entities.push({ type: e.type, text: text.slice(at.start, at.end), start: at.start, end: at.end });
        }
        const issues = [];
        for (const i of Array.isArray(ai.issues) ? ai.issues : []) {
            if (!['missing_surname', 'missing_date', 'vague'].includes(i?.type)) continue;
            const at = locate(text, i.text) || { start: 0, end: 0 };
            issues.push({ type: i.type, text: text.slice(at.start, at.end), start: at.start, end: at.end, message: clip(i.message, 160) || 'Information manquante.' });
        }
        return {
            ...base,
            summary: clip(ai.summary, 70) || base.summary,
            entities: entities.length ? entities.sort((a, b) => a.start - b.start) : base.entities,
            issues: issues.length ? issues : base.issues,
        };
    },
    correcteur(ai, base, text) {
        const used = [];
        const edits = [];
        for (const e of Array.isArray(ai.edits) ? ai.edits : []) {
            if (typeof e?.before !== 'string' || typeof e?.after !== 'string' || e.before === e.after) continue;
            if (/\d/.test(e.before) || /\d/.test(e.after)) continue;                       // never touch facts
            if (e.before.replace(/[\s'’"«»\u00a0\u202f]/g, '') === e.after.replace(/[\s'’"«»\u00a0\u202f]/g, '')) continue; // typography only
            if (TYPO_ONLY.test(e.before) || e.before.length > 40) continue;
            const at = locate(text, e.before, used);
            if (!at) continue;
            used.push([at.start, at.end]);
            edits.push({ start: at.start, end: at.end, before: e.before, after: e.after, rule: clip(e.rule, 30) || 'orthographe' });
        }
        const applied = applyEdits(text, edits);
        const n = applied.edits.length;
        return {
            summary: n ? `${n} correction${n > 1 ? 's' : ''}` : 'Aucune faute détectée',
            count: n,
            edits: applied.edits,
            text: applied.text,
        };
    },
    verificateur(ai, base, text) {
        const alerts = [];
        for (const a of Array.isArray(ai.alerts) ? ai.alerts : []) {
            const used = [];
            const spans = [];
            for (const q of Array.isArray(a?.quotes) ? a.quotes : []) {
                const at = locate(text, String(q), used);
                if (!at) continue;
                used.push([at.start, at.end]);
                spans.push({ start: at.start, end: at.end, text: text.slice(at.start, at.end) });
            }
            if (!spans.length || !a?.message) continue;
            alerts.push({ type: clip(a.type, 30) || 'fact_conflict', message: clip(a.message, 200), spans, resolution: null });
        }
        const summary = alerts.length
            ? (clip(ai.summary, 70).startsWith('Alerte') ? clip(ai.summary, 70) : `Alerte : ${clip(alerts[0].message, 60)}`)
            : 'Aucune contradiction détectée';
        return { summary, alerts, edits: [], text };
    },
    organisateur(ai, base) {
        const title = clip(ai.title, 60).replace(/[.\s]+$/, '');
        if (!title || title.includes('[')) return base;
        return { ...base, title, summary: `${base.paragraphs.length} paragraphe${base.paragraphs.length > 1 ? 's' : ''} · titre : « ${title} »` };
    },
    redacteur(ai, base) {
        let abstract = clip(ai.abstract, 400);
        if (abstract.length > 170) abstract = `${abstract.slice(0, 167).replace(/\s+\S*$/u, '')}…`;
        const notes = (Array.isArray(ai.notes) ? ai.notes : []).map((n) => clip(String(n), 160)).filter(Boolean).slice(0, 6);
        const allNotes = [...new Set([...base.notes, ...notes])].slice(0, 8);
        return {
            ...base,
            abstract: abstract || base.abstract,
            notes: allNotes,
            summary: allNotes.length ? `Texte final prêt · ${allNotes.length} point${allNotes.length > 1 ? 's' : ''} à compléter` : 'Texte final prêt',
        };
    },
};

/**
 * Runs the five agents. `emit(event)` receives her protocol events.
 * @returns {Promise<{outputs: object, aiUsed: number, aiFailures: object[]}>}
 */
export async function runPipeline({ text, redacted, env, ai, emit, log }) {
    const outputs = {};
    let aiUp = ai.enabled;
    let aiUsed = 0;
    const aiFailures = [];
    for (const [index, agent] of AGENTS.entries()) {
        emit({ type: 'start', agent: agent.id, index });
        const base = MOCK_AGENTS[agent.id](text, outputs); // her rules, on the original text (never leaves the server)
        let output = null;
        if (aiUp) {
            const context = agent.id === 'redacteur'
                ? `\nTitre retenu : ${outputs.organisateur?.title ?? ''}\nAlertes : ${(outputs.verificateur?.alerts ?? []).map((a) => a.message).join(' | ') || 'aucune'}`
                : '';
            for (let attempt = 1; attempt <= 2 && !output; attempt++) {
                try {
                    const answer = await chatJson(env, { system: PROMPTS[agent.id], user: `Texte :\n"""${redacted}"""${context}` });
                    const merged = MERGE[agent.id](answer, base, text);
                    const problem = validateAgentOutput(agent.id, merged);
                    if (!problem) output = { ...merged, source: 'ai', model: ai.model };
                    else if (attempt === 2) aiFailures.push({ agent: agent.id, kind: 'invalid', detail: problem });
                } catch (err) {
                    const kind = err?.kind || 'unknown';
                    aiFailures.push({ agent: agent.id, kind, status: err?.status });
                    log({ agent: agent.id, kind, status: err?.status, detail: err?.message });
                    if (kind === 'auth' || kind === 'model') aiUp = false; // bad key / missing model: no point asking again
                    if (kind !== 'json') break;        // only a malformed answer is retried
                }
            }
        }
        if (!output) output = { ...base, source: 'local' };
        else aiUsed++;
        outputs[agent.id] = output;
        emit({ type: 'done', agent: agent.id, index, output });
    }
    return { outputs, aiUsed, aiFailures };
}

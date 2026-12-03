/**
 * Museum layer on top of the teammate's DocAgent result: the curator's
 * structured fields, the list of problems (with severity), the clean label,
 * the sample text, and the exports. Her own logic is not changed.
 */
import { THEME_2046 } from '../config/theme2046';
import { buildFiche, ficheToMarkdown } from '../rooms/docagent/agents/fiche.js';
import { buildFinalText } from '../rooms/docagent/agents/suggestions.js';

const MAX_YEAR = THEME_2046.atelier.maxYear;
const YEAR_RE = /(?<!\d)(1[5-9]\d{2}|20\d{2}|21\d{2})(?!\d)/g;

/** 1-click sample for the jury: spelling mistakes, year 2051 > 2046, no inventor,
 *  date contradiction (2051 / 2053), weight contradiction, personal data. */
export const SAMPLE_TEXT =
    "En 2051, le premier filtre a eau solaire a été invanté pour les villages du desert. " +
    "Grace a lui, des milliers de familles on eu accès a l'eau potable. " +
    "Le projet, commencé en 2053, a été financer par trente pays. " +
    "Le filtre pèse 3 kg, mais la fiche technique indique 12 kg. " +
    'Contact : Jeanne Martin, jeanne.martin@exemple.fr, 06 12 34 56 78.';

/** Part of the text before a contact / signature line (not about the invention). */
const bodyEnd = (text) => {
    const m = /(?:^|[.\n]\s*)(?:contact|rédigé par|auteur|autrice|signé)\s*:?/i.exec(text);
    return m ? m.index : text.length;
};

export function curatorFields(result, submitted) {
    const fiche = buildFiche(result, submitted);
    const analyste = result?.agents?.analyste;
    const end = bodyEnd(submitted);
    const inBody = (e) => e.start < end;
    const ents = (type) => [...new Set((analyste?.entities ?? []).filter((e) => e.type === type && inBody(e)).map((e) => e.text))];
    const years = [...new Set((submitted.slice(0, end).match(YEAR_RE) ?? []).map(Number))].sort((a, b) => a - b);
    return {
        title: fiche.title,
        years,
        inventors: fiche.people.filter((p) => submitted.indexOf(p.name) < end),
        places: ents('place'),
        organisations: ents('organisation'),
        fiche,
    };
}

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2 };

export function museumProblems(result, submitted) {
    const fields = curatorFields(result, submitted);
    const list = [];
    for (const y of fields.years.filter((y) => y > MAX_YEAR)) {
        list.push({ severity: 'critical', label: `Année ${y} impossible`, detail: `Le musée présente les inventions jusqu'en ${MAX_YEAR}.`, agent: 'Musée' });
    }
    if (!fields.years.length) list.push({ severity: 'warning', label: 'Date manquante', detail: "Aucune année d'invention dans le texte.", agent: 'Musée' });
    if (!fields.inventors.length) list.push({ severity: 'warning', label: 'Inventeur manquant', detail: "Le texte ne dit pas qui a inventé l'objet.", agent: 'Musée' });
    for (const a of result?.agents?.verificateur?.alerts ?? []) {
        list.push({ severity: 'critical', label: 'Contradiction', detail: a.message, agent: 'Vérificateur' });
    }
    for (const i of result?.agents?.analyste?.issues ?? []) {
        list.push({ severity: i.type === 'vague' ? 'info' : 'warning', label: i.type === 'missing_surname' ? 'Nom de famille manquant' : i.type === 'missing_date' ? 'Date manquante' : 'Formulation vague', detail: i.message, agent: 'Analyste' });
    }
    const seen = new Set();
    return list
        .filter((p) => { const k = `${p.label}|${p.detail}`; if (seen.has(k)) return false; seen.add(k); return true; })
        .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

/** The clean museum label (cartel): uses only the corrections the curator accepted. */
export function museumLabel(state) {
    const { result, submitted, suggestions, decisions } = state;
    const fields = curatorFields(result, submitted);
    const text = buildFinalText(submitted, suggestions, decisions);
    return {
        title: fields.title,
        meta: [fields.years.join(' · ') || 'Date à préciser', fields.inventors.map((p) => p.name).join(', ') || 'Inventeur à préciser'].join(' — '),
        abstract: result?.abstract || '',
        text: text.slice(0, bodyEnd(text)).trim(),
    };
}

export function catalogueEntry(state, mode) {
    const { result, submitted } = state;
    const fields = curatorFields(result, submitted);
    const label = museumLabel(state);
    return {
        format: 'elites-museum/catalogue-entry@1',
        generatedAt: new Date().toISOString(),
        generatedBy: { app: 'DocAgent', mode: mode?.kind ?? 'local', model: mode?.kind === 'local' ? null : mode?.model ?? null },
        title: fields.title,
        years: fields.years,
        inventors: fields.inventors.map((p) => ({ name: p.name, missingSurname: p.missingSurname })),
        places: fields.places,
        organisations: fields.organisations,
        label: { title: label.title, meta: label.meta, text: label.text },
        summary: result?.abstract ?? '',
        problems: museumProblems(result, submitted),
        toCheck: result?.notes ?? [],
    };
}

const slug = (s) => (s || 'fiche').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'fiche';

function download(content, type, name) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(state, mode) {
    const entry = catalogueEntry(state, mode);
    download(`${JSON.stringify(entry, null, 2)}\n`, 'application/json;charset=utf-8', `catalogue-${slug(entry.title)}.json`);
}

export function exportMarkdown(state) {
    const f = curatorFields(state.result, state.submitted).fiche;
    download(ficheToMarkdown({ ...f, text: museumLabel(state).text }), 'text/markdown;charset=utf-8', `docagent-${slug(f.title)}.md`);
}

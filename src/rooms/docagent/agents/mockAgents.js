// Mock agents: rule-based French text processing, no network.
// Works on any French text; the rules are tuned so that the room's example
// (spelling mistakes, 2029/2031 contradiction, missing surname) is fully
// handled. Each function returns exactly the JSON described in schemas.js.

import { applyEdits } from './textEdits.js';

const L = '\\p{L}';
const NB = ' '; // non-breaking space (French typography)

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const isUpper = (c) => !!c && c === c.toUpperCase() && c !== c.toLowerCase();
const keepCase = (orig, repl) => (isUpper(orig[0]) ? capitalize(repl) : repl);
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const startsWithVowel = (s) => /^[aeiouyhàâéèêëîïôöûü]/i.test(s);
const deName = (name) => (startsWithVowel(name) ? `d’${name}` : `de ${name}`);

/** Iterates regex matches with group indices (`d` flag required). */
function* matches(text, re) {
  re.lastIndex = 0;
  yield* text.matchAll(re);
}

/** Edit replacing capture group `g` of match `m`. */
const groupEdit = (m, g, after, rule) => ({
  start: m.indices[g][0],
  end: m.indices[g][1],
  before: m[g],
  after,
  rule,
});

// ─── Sentences ──────────────────────────────────────────────────────────────

/** @returns {Array<{start: number, end: number, text: string}>} */
export function splitSentences(text) {
  const out = [];
  const re = /[^.!?…\n]+(?:[.!?…]+(?:\s*[»"”)])?)?/gu;
  for (const m of text.matchAll(re)) {
    const lead = m[0].length - m[0].trimStart().length;
    const body = m[0].trim();
    if (!/\p{L}/u.test(body)) continue;
    const start = m.index + lead;
    out.push({ start, end: start + body.length, text: body });
  }
  return out;
}

const YEAR_RE = /(?<!\d)(1[5-9]\d{2}|20\d{2}|21\d{2})(?!\d)/g;

// ─── Analyste ───────────────────────────────────────────────────────────────

// Capitalized words that are not people.
const NOT_NAMES = new Set(
  (
    'Le La Les Un Une Des Du De En Au Aux Dans Sur Sous Par Pour Avec Sans Chez Vers Grâce Grace Après Avant ' +
    'Depuis Pendant Quand Lorsque Puis Alors Mais Et Ou Donc Or Ni Car Si Comme Ainsi Enfin Ensuite Aujourd ' +
    'Demain Hier Il Elle Ils Elles On Nous Vous Je Tu Ce Cet Cette Ces Mon Ma Mes Ton Ta Tes Son Sa Ses ' +
    'Notre Nos Votre Vos Leur Leurs Tout Toute Tous Toutes Chaque Personne Rien Cela Ça Celui Celle Ceux ' +
    'Voici Voilà Oui Non Merci Bonjour Monsieur Madame Mademoiselle Docteur Professeur Projet Souvenir ' +
    'Janvier Février Mars Avril Mai Juin Juillet Août Septembre Octobre Novembre Décembre ' +
    'Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche ' +
    'France Paris Europe Afrique Asie Amérique Océanie Terre Lune Soleil Atlantique Pacifique Méditerranée ' +
    'Marseille Lyon Lille Toulouse Nantes Bordeaux Nice Strasbourg Montpellier Rennes Bruxelles Genève ' +
    'Internet État Etat Nations Unies ONU Union'
  ).split(' '),
);
const PERSON_VERB = new RegExp(
  `^\\s+(?:(?:a|avait|aura|est|était|fut|sera|ont|disait|dit|répétait|raconte|racontait|se|ne|lui|me|y)(?!${L})|[snm]['’])`,
  'u',
);
const PERSON_PREP = /(?:selon|avec|par|pour|chez)\s+$/iu;
const NAME_RE = new RegExp(`(?<![${L}'’-])(\\p{Lu}\\p{Ll}+(?:-\\p{Lu}\\p{Ll}+)?)(?!${L})`, 'gud');

export function analyste(text) {
  const sentences = splitSentences(text);
  const entities = [];
  const issues = [];

  for (const m of text.matchAll(YEAR_RE)) {
    entities.push({ type: 'date', text: m[0], start: m.index, end: m.index + m[0].length });
  }

  const seenMissing = new Set();
  let consumedUntil = -1;
  for (const m of matches(text, NAME_RE)) {
    const [start, end] = m.indices[1];
    if (start < consumedUntil) continue;
    const name = m[1];
    if (NOT_NAMES.has(name)) continue;
    const after = text.slice(end);
    const next = after.match(new RegExp(`^ (\\p{Lu}\\p{Ll}+(?:-\\p{Lu}\\p{Ll}+)?)(?!${L})`, 'u'));
    if (next && !NOT_NAMES.has(next[1])) {
      // Two capitalized words in a row: a full name.
      const fullEnd = end + next[0].length;
      entities.push({ type: 'person', text: text.slice(start, fullEnd), start, end: fullEnd });
      consumedUntil = fullEnd;
      continue;
    }
    const looksLikePerson = PERSON_VERB.test(after) || PERSON_PREP.test(text.slice(Math.max(0, start - 8), start));
    if (!looksLikePerson) continue;
    entities.push({ type: 'person', text: name, start, end });
    if (!seenMissing.has(name)) {
      seenMissing.add(name);
      issues.push({
        type: 'missing_surname',
        text: name,
        start,
        end,
        message: `« ${name} » est cité sans nom de famille.`,
      });
    }
  }
  entities.sort((a, b) => a.start - b.start);

  const words = (text.match(/\p{L}+(?:['’-]\p{L}+)*/gu) ?? []).length;
  const dates = entities.filter((e) => e.type === 'date').length;
  const parts = [plural(sentences.length, 'phrase'), plural(dates, 'date')];
  if (issues.length) parts.push(`nom de famille manquant : ${[...seenMissing].join(', ')}`);

  return {
    summary: capitalize(parts.join(' · ')),
    stats: { sentences: sentences.length, words, characters: text.length },
    entities,
    issues,
  };
}

// ─── Correcteur ─────────────────────────────────────────────────────────────
// Only real mistakes: spelling, accents, agreement, grammar. Never style,
// typography (apostrophes, spaces) or facts (dates, names, numbers).

const ACCENTS = {
  echelle: 'échelle', grace: 'grâce', deja: 'déjà', tres: 'très', apres: 'après', probleme: 'problème',
  problemes: 'problèmes', systeme: 'système', systemes: 'systèmes', planete: 'planète', memoire: 'mémoire',
  memoires: 'mémoires', reseau: 'réseau', reseaux: 'réseaux', etait: 'était', etaient: 'étaient', etre: 'être',
  meme: 'même', memes: 'mêmes', energie: 'énergie', electricite: 'électricité', societe: 'société',
  ecole: 'école', eleve: 'élève', eleves: 'élèves', equipe: 'équipe', generation: 'génération',
  generations: 'générations', premiere: 'première', derniere: 'dernière', recu: 'reçu', francais: 'français',
  francaise: 'française', etat: 'état', etats: 'états', ecrire: 'écrire', economie: 'économie',
  ecologie: 'écologie', decouverte: 'découverte', debut: 'début', developpement: 'développement',
  evenement: 'événement', evenements: 'événements', experience: 'expérience', reve: 'rêve', reves: 'rêves',
  fete: 'fête', foret: 'forêt', forets: 'forêts', tete: 'tête', bientot: 'bientôt', aout: 'août',
  annee: 'année', annees: 'années', idee: 'idée', idees: 'idées', cle: 'clé', ecran: 'écran',
  electrique: 'électrique', securite: 'sécurité', liberte: 'liberté', egalite: 'égalité', verite: 'vérité',
  realite: 'réalité', humanite: 'humanité', communaute: 'communauté', cooperative: 'coopérative',
  pres: 'près', creer: 'créer', reunion: 'réunion', reunions: 'réunions', mediatheque: 'médiathèque', bibliotheque: 'bibliothèque', acces: 'accès',
  numero: 'numéro', telephone: 'téléphone', general: 'général', generale: 'générale', different: 'différent',
  difference: 'différence', decouvert: 'découvert', boite: 'boîte',
  boites: 'boîtes', age: 'âge', ame: 'âme', fenetre: 'fenêtre', hopital: 'hôpital', ile: 'île', iles: 'îles',
  theatre: 'théâtre', musee: 'musée', vehicule: 'véhicule', eglise: 'église', epoque: 'époque', etoile: 'étoile',
  etoiles: 'étoiles', ecologique: 'écologique', energetique: 'énergétique', numerique: 'numérique',
};
// Misspellings that are not just a missing accent.
const SPELLING = {
  invanté: 'inventé', invantée: 'inventée', invantés: 'inventés', invantées: 'inventées', invanter: 'inventer',
  invantion: 'invention', invantions: 'inventions', invanteur: 'inventeur', invantrice: 'inventrice',
};
const stripAccents = (w) => w.normalize('NFD').replace(/\p{M}/gu, '');
const accentCount = (w) => w.normalize('NFD').length - stripAccents(w).length;
const WORD_RE = new RegExp(`(?<!${L})(${L}+)(?!${L})`, 'gud');

/** Correct form of a misspelled word, or null. Partially accented words
 *  (« electricité ») are fixed too, but never a word that already carries as
 *  many accents as the correct form (« prés » stays « prés »). */
function spellingFix(word) {
  const lower = word.toLowerCase();
  if (SPELLING[lower]) return { after: keepCase(word, SPELLING[lower]), rule: 'orthographe' };
  const target = ACCENTS[stripAccents(lower)];
  if (target && target !== lower && accentCount(lower) < accentCount(target)) {
    return { after: keepCase(word, target), rule: 'accent' };
  }
  return null;
}

// Plural after a quantity: « plusieurs milliers de personne » → personnes.
const QUANTITY = String.raw`(?:plusieurs|quelques|nombreux|nombreuses|(?:des\s+)?(?:dizaines|centaines|milliers|millions|milliards)\s+(?:de\s+|d['’])|beaucoup\s+(?:de\s+|d['’])|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|cent|mille|[2-9]|\d{2,})`;
const COUNTABLE =
  'personne|habitant|habitante|enfant|famille|année|jour|semaine|minute|heure|seconde|élève|citoyen|citoyenne|village|ville|région|litre|euro|kilomètre|mètre';
const PLURAL_RE = new RegExp(String.raw`(?<![${L}\d,.])${QUANTITY}\s*(${COUNTABLE})(?![${L}'’-])`, 'giud');

const NOT_VERBS = new Set(
  ('premier dernier hier cher fier amer hiver léger entier laser super cancer janvier février quartier métier ' +
    'papier chantier atelier danger étranger boulanger panier rocher clocher plancher foyer loyer cahier dossier ' +
    'collier escalier sentier calendrier courrier').split(' '),
);
const AUX = 'a|as|ai|ont|avons|avez|avait|avaient|avais|aura|auront|ait|été|ete';
const PARTICIPLE_RE = new RegExp(`(?<!${L})(?:${AUX})\\s+(${L}{2,}er)(?!${L})`, 'giud');

const ETE_RE = new RegExp(`(?<!${L})(?:a|ont|avait|avaient|aura|auront|ait)\\s+(ete)(?!${L})`, 'giud');

const ON_PARTICIPLES =
  'eu|été|pu|dû|vu|fait|dit|pris|mis|su|voulu|connu|reçu|perdu|vécu|appris|compris|obtenu|construit|bu|lu|cru';
const ON_RE = new RegExp(`(?<!${L})(on)\\s+(?:${ON_PARTICIPLES})(?!${L})`, 'giud');

const A_AFTER_RE = new RegExp(`(?<!${L})(?:grâce|grace|accès|acces|face|quant|conformément|recours)\\s+(a)(?!${L})`, 'giud');
const JUSQUA_RE = new RegExp(`(?<!${L})jusqu['’](a)(?!${L})`, 'giud');
const A_LOCUTION_RE = new RegExp(
  `(?<!${L}|n['’])(a)\\s+(?=(?:grande|petite) (?:échelle|echelle|vitesse)|(?:partir|cause|travers|côté|nouveau|propos|bord|peine|présent|condition|chaque)(?!${L})|peu près|l['’](?:avenir|époque|heure|instant|origine|intérieur|extérieur|étranger|école|est|ouest|aide)(?!${L})|la (?:fin|place|mer|campagne|surface|suite|fois|une)(?!${L}))`,
  'giud',
);

const FEMININE =
  'mémoire|memoire|ville|planète|terre|vie|histoire|idée|maison|énergie|société|équipe|région|côte|mer|population|génération|découverte|révolution|nation|communauté|famille|école|forêt|ressource|solution|victoire|lumière|voix|chose|journée|nuit|coopérative|mission|époque|machine|langue';
const FEM_RE = new RegExp(
  `(?<!${L})(?:(?:une|la|cette|sa|ma|ta|notre|votre|leur)\\s+|l['’])(?:${FEMININE}|eau)\\s+(${L}+é)(?!${L})`,
  'giud',
);

function correctionEdits(text) {
  const edits = [];
  const push = (e) => e && e.before !== e.after && edits.push(e);

  for (const m of matches(text, WORD_RE)) {
    const fix = spellingFix(m[1]);
    if (fix) push(groupEdit(m, 1, fix.after, fix.rule));
  }
  for (const m of matches(text, PLURAL_RE)) push(groupEdit(m, 1, `${m[1]}s`, 'accord au pluriel'));
  for (const m of matches(text, PARTICIPLE_RE)) {
    if (NOT_VERBS.has(m[1].toLowerCase())) continue;
    push(groupEdit(m, 1, `${m[1].slice(0, -2)}é`, 'participe passé'));
  }
  for (const m of matches(text, ETE_RE)) push(groupEdit(m, 1, 'été', 'accent'));
  for (const m of matches(text, ON_RE)) push(groupEdit(m, 1, keepCase(m[1], 'ont'), 'on / ont'));
  for (const re of [A_AFTER_RE, JUSQUA_RE, A_LOCUTION_RE]) {
    for (const m of matches(text, re)) push(groupEdit(m, 1, keepCase(m[1], 'à'), 'a / à'));
  }
  for (const m of matches(text, FEM_RE)) push(groupEdit(m, 1, `${m[1]}e`, 'accord au féminin'));

  // Capital at the start of a sentence (no spacing / typography changes).
  for (const m of matches(text, /(?:^|[.!?…]\s+)(\p{Ll})/gud)) push(groupEdit(m, 1, m[1].toUpperCase(), 'majuscule'));

  return edits;
}

export function correcteur(text) {
  const { text: out, edits } = applyEdits(text, correctionEdits(text));
  const n = edits.length;
  return {
    summary: n ? plural(n, 'correction') : 'Aucune faute détectée',
    count: n,
    edits,
    text: out,
  };
}

// ─── Vérificateur ───────────────────────────────────────────────────────────

const BEGIN_RE = new RegExp(`(?<!${L})(?:commenc|début|démarr|entam|initi|fondé|créé|inv[ae]nt)${L}*`, 'giu');
const ACHIEVE_RE = new RegExp(
  `(?<!${L})(?:lanc|inaugur|achev|termin|ouvert|réalis|livr|accompli|présenté|mis en service)${L}*`,
  'giu',
);

/** Year attached to the first event marker of a sentence ("fondée en 2040"):
 *  the nearest year, preferring years written after the verb. */
function eventYear(sentence, markerRe) {
  markerRe.lastIndex = 0;
  const marker = markerRe.exec(sentence.text);
  if (!marker) return null;
  let best = null;
  for (const y of sentence.text.matchAll(YEAR_RE)) {
    const dist = y.index >= marker.index ? y.index - marker.index : (marker.index - y.index) * 4;
    if (!best || dist < best.dist) best = { year: Number(y[0]), index: y.index, dist };
  }
  if (!best) return null;
  const start = sentence.start + best.index;
  return { year: best.year, start, end: start + 4 };
}

export function verificateur(text) {
  const sentences = splitSentences(text);
  const begins = [];
  const achieves = [];
  for (const s of sentences) {
    const b = eventYear(s, BEGIN_RE);
    const a = eventYear(s, ACHIEVE_RE);
    if (b) begins.push(b);
    if (a && (!b || a.start !== b.start)) achieves.push(a);
  }

  const alerts = [];
  const edits = [];
  const resolved = new Set();
  for (const b of begins) {
    const earlier = achieves.filter((a) => a.year < b.year).sort((x, y) => x.year - y.year)[0];
    if (!earlier || resolved.has(b.start)) continue;
    resolved.add(b.start);
    // Flagged only: a fact is never rewritten, the author decides.
    alerts.push({
      type: 'date_conflict',
      message: `Le début (${b.year}) est postérieur au lancement (${earlier.year}) : à vérifier.`,
      spans: [
        { start: earlier.start, end: earlier.end, text: String(earlier.year) },
        { start: b.start, end: b.end, text: String(b.year) },
      ],
      resolution: null,
    });
  }
  // Same kind of event dated twice differently: flagged, not auto-resolved.
  for (const group of [begins, achieves]) {
    const years = [...new Set(group.map((e) => e.year))];
    if (years.length > 1 && !alerts.length) {
      alerts.push({
        type: 'date_conflict',
        message: `Le même événement semble daté ${years.join(' et ')}.`,
        spans: group.map((e) => ({ start: e.start, end: e.end, text: String(e.year) })),
        resolution: null,
      });
    }
  }

  const { text: out, edits: applied } = applyEdits(text, edits);
  const first = alerts[0];
  const summary = first
    ? `Alerte : date incohérente ${first.spans.map((s) => s.text).join('/')}${alerts.length > 1 ? ` (+${alerts.length - 1})` : ''}`
    : 'Aucune contradiction détectée';
  return { summary, alerts, edits: applied, text: out };
}

// ─── Organisateur ───────────────────────────────────────────────────────────

const TITLE_RE = new RegExp(
  `(?<!${L})(?:a|ont|avait|avaient)\\s+(?:été\\s+)?${L}+(?:é|i|u|it|is|ert|uit)(?:e|s|es)?\\s+((?:l['’]|(?:le|la|les|un|une|des|son|sa|ses|leur|leurs)\\s+)[^,.;:!?«»]+?)(?=\\s+(?:à|a|sur|en|dans|pour|avec|grâce|depuis|au|aux)\\s|[,.;:!?]|$)`,
  'u',
);

function proposeTitle(sentences, person) {
  if (!sentences.length) return 'Texte sans titre';
  const strip = (t) => t.replace(/^(?:en|dès|depuis|vers)\s+\d{4}\s*,?\s*/iu, '');
  // Prefer the sentence where the main person acts, then the first one.
  const ordered = [
    ...sentences.filter((s) => person && s.text.includes(person)),
    ...sentences,
  ].map((s) => strip(s.text));
  const first = ordered.find((t) => TITLE_RE.test(t)) ?? strip(sentences[0].text);
  const m = first.match(TITLE_RE);
  const core = (m ? m[1] : first.replace(/[.!?…]+$/u, ''))
    .split(/\s+/)
    .slice(0, 8)
    .join(' ')
    .replace(/\s+(?:de|du|des|et|à|au|en|le|la|les|l['’])$/iu, '');
  return capitalize(person && m && !core.includes(person) ? `${person} et ${core}` : core);
}

export function organisateur(text, previous = {}) {
  const sentences = splitSentences(text);
  const n = sentences.length;
  const breaks = new Set();
  if (n >= 3) {
    sentences.forEach((s, i) => {
      if (i > 0 && /[«“"]/.test(s.text)) breaks.add(i);
    });
  }
  if (n >= 5) breaks.add(Math.ceil(n / 2));

  const edits = [...breaks]
    .filter((i) => i > 0 && i < n)
    .map((i) => {
      const start = sentences[i - 1].end;
      const end = sentences[i].start;
      return { start, end, before: text.slice(start, end), after: '\n', rule: 'paragraphe' };
    });
  const { text: out, edits: applied } = applyEdits(text, edits);
  const paragraphs = out.split('\n').map((p) => p.trim()).filter(Boolean);

  const person = previous.analyste?.entities?.find((e) => e.type === 'person')?.text ?? null;
  const title = proposeTitle(sentences, person);
  return {
    summary: `${plural(paragraphs.length, 'paragraphe')} · titre : « ${title} »`,
    title,
    sentences: sentences.map(({ start, end }) => ({ start, end })),
    paragraphs,
    edits: applied,
    text: out,
  };
}

// ─── Rédacteur ──────────────────────────────────────────────────────────────

function typographyEdits(text) {
  const edits = [];
  for (const m of text.matchAll(new RegExp(`(?<=${L})'(?=${L})`, 'gu'))) {
    edits.push({ start: m.index, end: m.index + 1, before: "'", after: '’', rule: 'apostrophe' });
  }
  for (const m of text.matchAll(/«[  ]?(?=\S)/g)) {
    if (m[0] !== `«${NB}`) edits.push({ start: m.index, end: m.index + m[0].length, before: m[0], after: `«${NB}`, rule: 'guillemets' });
  }
  for (const m of text.matchAll(/(?<=\S)[  ]?»/g)) {
    if (m[0] !== `${NB}»`) edits.push({ start: m.index, end: m.index + m[0].length, before: m[0], after: `${NB}»`, rule: 'guillemets' });
  }
  for (const m of text.matchAll(/(?<=\p{L}|\d|») ?([:;!?])(?=\s|$)/gu)) {
    if (m[0] !== `${NB}${m[1]}`) edits.push({ start: m.index, end: m.index + m[0].length, before: m[0], after: `${NB}${m[1]}`, rule: 'ponctuation' });
  }
  const trimmed = text.trimEnd();
  if (trimmed && !/[.!?…»"”)]$/u.test(trimmed)) {
    edits.push({ start: trimmed.length, end: trimmed.length, before: '', after: '.', rule: 'point final' });
  }
  return edits;
}

/** One or two sentences, ≤ 170 characters, for the memory card. */
function makeAbstract(text) {
  const sentences = splitSentences(text).map((s) => s.text);
  // Skip a short framing sentence ("En 2046, j'ai visité…") when there is more.
  const body = sentences.length > 1 && sentences[0].length < 60 ? sentences.slice(1) : sentences;
  let out = '';
  for (const s of body) {
    if (out && (out + ' ' + s).length > 170) break;
    out = out ? `${out} ${s}` : s;
  }
  if (out.length > 170) out = `${out.slice(0, 167).replace(/\s+\S*$/u, '')}…`;
  return out;
}

export function redacteur(text, previous = {}) {
  const { text: out, edits } = applyEdits(text, typographyEdits(text));
  const notes = [];
  for (const issue of previous.analyste?.issues ?? []) {
    if (issue.type === 'missing_surname') notes.push(`Préciser le nom de famille ${deName(issue.text)}.`);
  }
  for (const alert of previous.verificateur?.alerts ?? []) {
    notes.push(
      alert.resolution
        ? `Confirmer la date retenue (${alert.resolution.after}).`
        : `Lever la contradiction : ${alert.message}`,
    );
  }
  const title = previous.organisateur?.title ?? proposeTitle(splitSentences(out), null);
  return {
    summary: notes.length ? `Texte final prêt · ${plural(notes.length, 'point')} à compléter` : 'Texte final prêt',
    title,
    abstract: makeAbstract(out),
    edits,
    notes,
    text: out,
  };
}

export const MOCK_AGENTS = { analyste, correcteur, verificateur, organisateur, redacteur };

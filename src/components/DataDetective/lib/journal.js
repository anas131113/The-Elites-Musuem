const KEY = 'data-detective-journal-v1';

// Empreinte SHA-256 (API Web Crypto, native navigateur + Node)
export async function sha256(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function loadJournal() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

// Construit une entrée de décision (pure, testable)
export async function buildEntry({ decision, motif, auteur, audit, sourceRows, prevHash = null }) {
  if (!['acceptee', 'a_verifier'].includes(decision)) throw new Error('Décision invalide');
  if (!motif || motif.trim().length < 5) throw new Error('Motif obligatoire (5 caractères min.)');
  const { leaderAvant, leaderApres } = audit.comparison;
  const entry = {
    date: new Date().toISOString(),
    auteur: auteur?.trim() || 'Visiteur anonyme',
    decision,
    motif: motif.trim(),
    resultatInitial: `${leaderAvant.domaine} (${leaderAvant.count})`,
    resultatCorrige: `${leaderApres.domaine} (${leaderApres.count})`,
    anomalies: audit.anomalies.map(a => ({ id: a.id, type: a.type })),
    empreinteDonnees: await sha256(sourceRows),
    prevHash,
  };
  entry.hash = await sha256(entry); // scelle l'entrée
  return entry;
}

// Ajoute une décision chaînée à la précédente et sauvegarde
export async function addDecision(params) {
  const journal = loadJournal();
  const entry = await buildEntry({ ...params, prevHash: journal.at(-1)?.hash ?? null });
  const next = [...journal, entry];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* stockage indisponible */ }
  window.dispatchEvent(new CustomEvent('dd:updated')); // prévient la borne 3D
  return next;
}

// Vérifie qu'aucune entrée n'a été modifiée après coup
export async function verifyJournal(journal) {
  let prev = null;
  for (const e of journal) {
    const { hash, ...rest } = e;
    if (rest.prevHash !== prev || (await sha256(rest)) !== hash) return false;
    prev = hash;
  }
  return true;
}

export function exportJournal(journal) {
  const blob = new Blob([JSON.stringify(journal, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: 'journal-data-detective.json',
  });
  a.click();
  URL.revokeObjectURL(a.href);
}
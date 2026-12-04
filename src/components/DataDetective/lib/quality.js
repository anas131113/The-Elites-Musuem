export const YEAR_MIN = 2006;
export const YEAR_MAX = 2046;

// "CRISPR-Cas9" et "Crispr Cas 9" → "crisprcas9"
export const normalize = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');

// Renvoie les lignes valides + la liste des anomalies (avec la règle violée)
export function detectAnomalies(rows) {
  const clean = [];
  const anomalies = [];
  const seen = new Map(); // clé normalisée -> id de la 1re occurrence

  for (const r of [...rows].sort((a, b) => a.id - b.id)) {
    if (!r.domaine || !r.domaine.trim()) {
      anomalies.push({ id: r.id, type: 'manquant', regle: 'Domaine vide : ligne non classable', ligne: r });
      continue;
    }
    if (!Number.isInteger(r.annee) || r.annee < YEAR_MIN || r.annee > YEAR_MAX) {
      anomalies.push({ id: r.id, type: 'incoherent', regle: `Année ${r.annee} hors période [${YEAR_MIN}–${YEAR_MAX}]`, ligne: r });
      continue;
    }
    const key = `${normalize(r.nom)}|${r.annee}`;
    if (seen.has(key)) {
      const refId = seen.get(key);
      anomalies.push({ id: r.id, type: 'doublon', regle: `Même nom normalisé + même année que #${refId}`, refId, ligne: r });
      continue;
    }
    seen.set(key, r.id);
    clean.push(r);
  }
  return { clean, anomalies };
}
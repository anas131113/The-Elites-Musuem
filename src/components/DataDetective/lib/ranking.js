import { detectAnomalies } from './quality.js';

export const UNCLASSIFIED = 'Non classé';

// Règle affichée au jury : score(domaine) = COUNT(innovations) GROUP BY domaine
export function computeRanking(rows) {
  const counts = {};
  for (const r of rows) {
    const d = r.domaine?.trim() || UNCLASSIFIED;
    counts[d] = (counts[d] || 0) + 1;
  }
  const sorted = Object.entries(counts)
    .map(([domaine, count]) => ({ domaine, count }))
    .sort((a, b) => b.count - a.count || a.domaine.localeCompare(b.domaine, 'fr'));
  // Rang "compétition" : en cas d'égalité, même rang (1, 2, 2, 4…)
  return sorted.map(e => ({ ...e, rang: sorted.findIndex(x => x.count === e.count) + 1 }));
}

export function compareRankings(before, after) {
  const afterMap = new Map(after.map(e => [e.domaine, e]));
  const rows = before.map(b => {
    const a = afterMap.get(b.domaine);
    return {
      domaine: b.domaine,
      avant: b.count,
      apres: a?.count ?? 0,
      delta: (a?.count ?? 0) - b.count,
      rangAvant: b.rang,
      rangApres: a?.rang ?? null, // null = domaine exclu
    };
  });
  return {
    rows,
    leaderAvant: before[0],
    leaderApres: after[0],
    leaderChange: before[0]?.domaine !== after[0]?.domaine,
  };
}

// Pipeline complet : données brutes → anomalies → classements → comparaison
export function runAudit(rows) {
  const { clean, anomalies } = detectAnomalies(rows);
  const before = computeRanking(rows);
  const after = computeRanking(clean);
  return {
    total: rows.length,
    valides: clean.length,
    anomalies,
    before,
    after,
    comparison: compareRankings(before, after),
  };
}
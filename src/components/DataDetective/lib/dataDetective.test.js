import { describe, it, expect } from 'vitest';
import data from '../data/innovations.json';
import { normalize, detectAnomalies } from './quality.js';
import { computeRanking, runAudit } from './ranking.js';

describe('normalize', () => {
  it('unifie casse, accents et ponctuation', () => {
    expect(normalize('CRISPR-Cas9')).toBe(normalize('Crispr Cas 9'));
    expect(normalize('Énergie')).toBe('energie');
  });
});

describe('detectAnomalies', () => {
  const { clean, anomalies } = detectAnomalies(data);

  it('détecte exactement les 4 anomalies attendues', () => {
    const got = anomalies.map(a => [a.id, a.type]);
    expect(got).toEqual([[11, 'doublon'], [12, 'doublon'], [32, 'incoherent'], [46, 'manquant']]);
  });

  it('garde la 1re occurrence des doublons', () => {
    expect(anomalies.find(a => a.id === 11).refId).toBe(1);
    expect(clean.some(r => r.id === 1)).toBe(true);
  });

  it('conservation : valides + anomalies = total', () => {
    expect(clean.length + anomalies.length).toBe(data.length);
  });
});

describe('computeRanking', () => {
  it('rang compétition en cas d’égalité', () => {
    const r = computeRanking([{ domaine: 'A' }, { domaine: 'B' }, { domaine: 'C' }, { domaine: 'C' }]);
    expect(r.map(e => e.rang)).toEqual([1, 2, 2]);
  });
});

describe('runAudit (effet de la correction)', () => {
  const audit = runAudit(data);
  const row = d => audit.comparison.rows.find(r => r.domaine === d);

  it('46 lignes → 42 valides', () => {
    expect(audit.total).toBe(46);
    expect(audit.valides).toBe(42);
  });

  it('Santé 12 → 10, IA reste 11, Énergie 9 → 8', () => {
    expect([row('Santé').avant, row('Santé').apres]).toEqual([12, 10]);
    expect([row('IA').avant, row('IA').apres]).toEqual([11, 11]);
    expect([row('Énergie').avant, row('Énergie').apres]).toEqual([9, 8]);
  });

  it('le n°1 change : Santé → IA', () => {
    expect(audit.comparison.leaderAvant.domaine).toBe('Santé');
    expect(audit.comparison.leaderApres.domaine).toBe('IA');
    expect(audit.comparison.leaderChange).toBe(true);
  });

  it('somme des deltas = − nombre d’anomalies', () => {
    const sum = audit.comparison.rows.reduce((s, r) => s + r.delta, 0);
    expect(sum).toBe(-audit.anomalies.length);
  });
});
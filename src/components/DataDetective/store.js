import { useSyncExternalStore } from 'react';
import data from './data/innovations.json';
import { runAudit } from './lib/ranking.js';
import { loadJournal, verifyJournal } from './lib/journal.js';

// Données et audit calculés une seule fois (moteur inchangé)
export const DATA = data;
export const AUDIT = runAudit(data);
export const ANOMALY_BY_ID = new Map(AUDIT.anomalies.map(a => [a.id, a]));

export const DOMAIN_COLORS = {
  'Santé': '#ff7eb6', 'IA': '#46e6ff', 'Énergie': '#f5c451',
  'Espace': '#b69cff', 'Environnement': '#4ade80', 'Non classé': '#9aa4b8',
};
export const ANOMALY_COLOR = '#ff3b5c';

// Mini-store partagé entre la scène 3D (dans le Canvas) et le HUD (DOM)
let state = {
  inRoom: false,       // caméra dans l'Observatoire
  flash: false,        // flash de téléportation
  step: 0,             // 0 Résultat · 1 Source · 2 Rejouer · 3 Décider · 4 Journal
  corrected: false,    // interrupteur "après correction" (étape Rejouer)
  selectedId: null,    // cube de donnée inspecté
  scanId: null,        // cible courante du laser pendant le scan
  scanning: false,
  journal: loadJournal(),
  integrity: true,
  roomError: null,     // message d'erreur si l'Observatoire plante
  autoEnter: typeof window !== 'undefined' && window.location.hash === '#data-detective',
};
const subs = new Set();

export const dd = {
  get: () => state,
  set: patch => {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    subs.forEach(f => f());
  },
  subscribe: f => { subs.add(f); return () => subs.delete(f); },
};

// Hook : ne sélectionner que des valeurs primitives ou des références stables
export const useDD = sel => useSyncExternalStore(dd.subscribe, () => sel(dd.get()));

export const isAccepted = s => s.journal.at(-1)?.decision === 'acceptee';
// La scène montre la version corrigée : en étape Rejouer selon l'interrupteur, sinon selon la décision
export const showsCorrected = s => (s.step === 2 ? s.corrected : isAccepted(s));

function refreshJournal() {
  const journal = loadJournal();
  dd.set({ journal });
  verifyJournal(journal).then(integrity => dd.set({ integrity }));
}
if (typeof window !== 'undefined') {
  window.addEventListener('dd:updated', refreshJournal);
  verifyJournal(state.journal).then(integrity => dd.set({ integrity }));
}
// One short line per agent (≈ 5 words), shown as the room's subtitle.
// While an agent works: what it is doing. Once done: what it found.
// A backend may provide `output.headline`; otherwise it is derived here.

const WORKING = {
  analyste: 'Lecture du texte…',
  correcteur: 'Chasse aux fautes…',
  verificateur: 'Vérification des faits…',
  organisateur: 'Rangement des informations…',
  redacteur: 'Rédaction du résumé…',
};

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** @returns {{text: string, alert: boolean}} */
export function workingHeadline(agentId) {
  return { text: WORKING[agentId] ?? 'Traitement…', alert: false };
}

/** @returns {{text: string, alert: boolean}} */
export function doneHeadline(agentId, output = {}) {
  if (typeof output.headline === 'string' && output.headline.trim()) {
    return { text: output.headline.trim(), alert: output.headline.startsWith('Alerte') };
  }
  switch (agentId) {
    case 'analyste': {
      const missing = (output.issues ?? []).find((i) => i.type === 'missing_surname');
      if (missing) return { text: `Nom de famille manquant : ${missing.text}`, alert: false };
      const n = output.entities?.length ?? 0;
      return { text: n ? plural(n, 'repère trouvé', 'repères trouvés') : 'Texte lu', alert: false };
    }
    case 'correcteur': {
      const n = output.count ?? output.edits?.length ?? 0;
      return { text: n ? plural(n, 'faute corrigée', 'fautes corrigées') : 'Aucune faute', alert: false };
    }
    case 'verificateur': {
      const alert = output.alerts?.[0];
      if (!alert) return { text: 'Aucune contradiction', alert: false };
      const values = [...new Set(alert.spans.map((s) => s.text))];
      return {
        text: alert.type === 'date_conflict' && values.length >= 2 ? `Date incohérente : ${values.slice(0, 2).join(' ou ')} ?` : 'Contradiction détectée',
        alert: true,
      };
    }
    case 'organisateur': {
      const n = output.sentences?.length ?? output.paragraphs?.length ?? 0;
      return { text: n ? plural(n, 'information rangée', 'informations rangées') : 'Informations rangées', alert: false };
    }
    case 'redacteur':
      return { text: 'Résumé prêt', alert: false };
    default:
      return { text: output.summary ?? '', alert: false };
  }
}

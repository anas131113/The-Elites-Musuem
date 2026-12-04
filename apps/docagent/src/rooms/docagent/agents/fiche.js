// The « fiche »: what the result card shows, and its Markdown export.

const YEAR_RE = /(?<!\d)(1[5-9]\d{2}|20\d{2}|21\d{2})(?!\d)/g;

/**
 * @param {object} result   DocAgentResult (schemas.js)
 * @param {string} original the visitor's text
 */
export function buildFiche(result, original) {
  const agents = result?.agents ?? {};
  const text = result?.restoredText ?? '';
  const people = [];
  for (const e of agents.analyste?.entities ?? []) {
    if (e.type === 'person' && !people.some((p) => p.name === e.text)) {
      const missing = (agents.analyste?.issues ?? []).some((i) => i.type === 'missing_surname' && i.text === e.text);
      people.push({ name: e.text, missingSurname: missing });
    }
  }
  const years = [...new Set(text.match(YEAR_RE) ?? [])];
  const alerts = (agents.verificateur?.alerts ?? []).map((a) => {
    const values = [...new Set(a.spans.map((s) => s.text))];
    return {
      label: a.type === 'date_conflict' && values.length > 1 ? `Date incohérente : ${values.join(' ou ')}` : 'Contradiction',
      detail: a.message,
    };
  });
  return {
    title: result?.title || 'Texte remis au propre',
    date: years.join(' · ') || null,
    people,
    alerts,
    abstract: result?.abstract || text.slice(0, 170),
    notes: result?.notes ?? [],
    text,
    original: original ?? '',
    corrections: agents.correcteur?.count ?? null,
  };
}

export function ficheToMarkdown(f) {
  const lines = [`# ${f.title}`, ''];
  if (f.date) lines.push(`**Date :** ${f.date}  `);
  if (f.people.length) {
    lines.push(`**Personnes :** ${f.people.map((p) => (p.missingSurname ? `${p.name} (nom de famille manquant)` : p.name)).join(', ')}  `);
  }
  if (f.corrections != null) lines.push(`**Fautes corrigées :** ${f.corrections}  `);
  lines.push('');
  if (f.alerts.length) {
    lines.push('## ⚠ Alertes', '');
    for (const a of f.alerts) lines.push(`- **${a.label}** — ${a.detail}`);
    lines.push('');
  }
  lines.push('## Résumé', '', f.abstract, '', '## Texte remis au propre', '', f.text, '');
  if (f.notes.length) {
    lines.push('## À vérifier', '');
    for (const n of f.notes) lines.push(`- ${n}`);
    lines.push('');
  }
  lines.push('## Texte d’origine', '', f.original, '', '---', '_Fiche générée par DocAgent._', '');
  return lines.join('\n');
}

/** Triggers the download of the fiche as a .md file. */
export function downloadFiche(f) {
  const slug =
    f.title
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'fiche';
  const blob = new Blob([ficheToMarkdown(f)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `docagent-${slug}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { useState, useEffect } from 'react';
import { DATA, AUDIT, ANOMALY_BY_ID, DOMAIN_COLORS, dd, useDD, isAccepted, showsCorrected } from './store.js';
import { UNCLASSIFIED } from './lib/ranking.js';
import { YEAR_MIN, YEAR_MAX } from './lib/quality.js';
import { addDecision, exportJournal } from './lib/journal.js';

const TYPE_META = {
  doublon: { label: 'Doublon', icon: '⧉', cls: 'dup' },
  incoherent: { label: 'Incohérence', icon: '⚠', cls: 'inc' },
  manquant: { label: 'Donnée manquante', icon: '∅', cls: 'mis' },
};
const DECISION_LABEL = { acceptee: 'Correction acceptée', a_verifier: 'Laissée à vérifier' };
const STEPS = ['Résultat', 'Source', 'Rejouer', 'Décider', 'Journal'];
const { comparison } = AUDIT;
const { leaderAvant, leaderApres } = comparison;
const SUM_DELTA = comparison.rows.reduce((s, r) => s + r.delta, 0);

// Scan laser : le faisceau vise chaque anomalie, puis la correction s'applique
function runScan() {
  if (dd.get().scanning) return;
  dd.set({ scanning: true, corrected: false, selectedId: null });
  AUDIT.anomalies.forEach((a, i) => setTimeout(() => dd.set({ scanId: a.id }), i * 900));
  setTimeout(() => dd.set({ scanId: null, scanning: false, corrected: true }), AUDIT.anomalies.length * 900 + 200);
}

function Inspector({ id }) {
  const r = DATA.find(x => x.id === id);
  const a = ANOMALY_BY_ID.get(id);
  if (!r) return null;
  return (
    <div className={`dd-inspect ${a ? 'bad' : ''}`}>
      <button className="dd-x" onClick={() => dd.set({ selectedId: null })} aria-label="Fermer">✕</button>
      <p className="dd-label">Donnée inspectée · #{r.id}</p>
      <b>{r.nom}</b>
      <dl>
        <dt>Année</dt><dd>{r.annee}</dd>
        <dt>Domaine</dt><dd>{r.domaine || <em>vide</em>}</dd>
        <dt>Statut</dt><dd>{r.statut}</dd>
        <dt>Source</dt><dd>{r.source}</dd>
      </dl>
      {a
        ? <p className="dd-inspect-verdict"><span className={`dd-tag ${TYPE_META[a.type].cls}`}>{TYPE_META[a.type].icon} {TYPE_META[a.type].label}</span> {a.regle}</p>
        : <p className="dd-inspect-verdict ok">✓ Conforme aux 3 règles</p>}
    </div>
  );
}

function Panel() {
  const step = useDD(s => s.step);
  const corrected = useDD(s => s.corrected);
  const scanning = useDD(s => s.scanning);
  const scanId = useDD(s => s.scanId);
  const selectedId = useDD(s => s.selectedId);
  const journal = useDD(s => s.journal);
  const integrity = useDD(s => s.integrity);
  const accepted = useDD(isAccepted);
  const viewCorrected = useDD(showsCorrected);

  const [domain, setDomain] = useState(leaderAvant.domaine);
  const [form, setForm] = useState({ decision: 'acceptee', motif: '', auteur: '' });
  const [error, setError] = useState('');

  const last = journal.at(-1);
  const shown = viewCorrected ? AUDIT.after : AUDIT.before;
  const domainRows = DATA.filter(r => (r.domaine?.trim() || UNCLASSIFIED) === domain);
  const go = i => dd.set({ step: i, selectedId: null });

  const submit = async () => {
    try {
      setError('');
      await addDecision({ ...form, audit: AUDIT, sourceRows: DATA });
      setForm(f => ({ ...f, motif: '' }));
      go(4);
    } catch (e) { setError(e.message); }
  };

  return (
    <aside className="dd-hud" onKeyDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      <header className="dd-head">
        <div>
          <p className="dd-kicker">Observatoire des Archives</p>
          <h2>Data <span>Detective</span></h2>
        </div>
        <button className="dd-exit" onClick={() => window.dispatchEvent(new CustomEvent('dd:exit'))}>⟵ Quitter <kbd>Échap</kbd></button>
      </header>

      <nav className="dd-stepper">
        {STEPS.map((s, i) => (
          <button key={s} className={`${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`} onClick={() => go(i)}>
            <span className="dd-dot">{i === 0 ? '◎' : i === 4 ? '☰' : i}</span>{s}
          </button>
        ))}
      </nav>

      {step === 0 && (
        <section className="dd-section" key="s0">
          <p className="dd-label">🏆 Domaine le plus innovant</p>
          <p className="dd-hero-name">{shown[0].domaine} <span>{shown[0].count}</span></p>
          <span className={`dd-badge ${accepted ? 'ok' : last ? 'warn' : 'neutral'}`}>
            {accepted ? '✓ Données corrigées' : last ? '⚠ Anomalie laissée à vérifier' : '? Résultat non vérifié'}
          </span>
          <ol className="dd-rank">
            {shown.map(e => (
              <li key={e.domaine}><i style={{ background: DOMAIN_COLORS[e.domaine] }} />{e.rang}. {e.domaine}<b>{e.count}</b></li>
            ))}
          </ol>
          <button className="dd-cta" onClick={() => go(1)}>Peut-on faire confiance à ce résultat ? →</button>
        </section>
      )}

      {step === 1 && (
        <section className="dd-section" key="s1">
          <div className="dd-lineage">
            <div><span>📄 Source</span><b>innovations.json · {AUDIT.total} lignes</b></div>
            <div><span>ƒ Règle</span><b>COUNT(*) GROUP BY domaine</b></div>
            <div className="gold"><span>🏆 Résultat</span><b>{leaderAvant.domaine} = {leaderAvant.count}</b></div>
          </div>
          <div className="dd-chips">
            {AUDIT.before.map(e => (
              <button key={e.domaine} className={e.domaine === domain ? 'active' : ''} onClick={() => setDomain(e.domaine)}>
                {e.domaine} <b>{e.count}</b>
              </button>
            ))}
          </div>
          <div className="dd-table-wrap">
            <table className="dd-table">
              <tbody>
                {domainRows.map(r => {
                  const a = ANOMALY_BY_ID.get(r.id);
                  return (
                    <tr key={r.id} className={`${a ? 'dd-bad' : ''} ${selectedId === r.id ? 'sel' : ''}`} onClick={() => dd.set({ selectedId: r.id })}>
                      <td>#{r.id}</td>
                      <td>{r.nom}{a && <span className={`dd-tag ${TYPE_META[a.type].cls}`}>{TYPE_META[a.type].icon}</span>}</td>
                      <td>{r.annee}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="dd-hint">{domain} : {domainRows.length} lignes → score {domainRows.length}. Cliquez une ligne ou un cube en orbite : le laser la cible.</p>
          <button className="dd-cta" onClick={() => go(2)}>Rejouer le contrôle →</button>
        </section>
      )}

      {step === 2 && (
        <section className="dd-section" key="s2">
          <p className="dd-label">{AUDIT.anomalies.length} anomalies détectées</p>
          <ul className="dd-anoms">
            {AUDIT.anomalies.map((a, i) => (
              <li key={a.id} className={`${TYPE_META[a.type].cls} ${scanId === a.id || selectedId === a.id ? 'scan' : ''}`}
                style={{ animationDelay: `${i * 100}ms` }} onClick={() => dd.set({ selectedId: a.id })}>
                <span className={`dd-tag ${TYPE_META[a.type].cls}`}>{TYPE_META[a.type].icon} {TYPE_META[a.type].label}</span>
                <b>#{a.id} « {a.ligne.nom} »</b>
                <small>{a.regle}</small>
                <em>−1 {a.ligne.domaine?.trim() || UNCLASSIFIED}</em>
              </li>
            ))}
          </ul>
          <p className="dd-hint">Règles : domaine non vide · année ∈ [{YEAR_MIN}–{YEAR_MAX}] · pas de doublon (nom normalisé + année)</p>

          <div className="dd-actions">
            <button className="dd-cta" disabled={scanning} onClick={runScan}>
              {scanning ? '◉ Scan laser en cours…' : corrected ? '↻ Rejouer le scan' : '▶ Lancer le scan laser'}
            </button>
            <div className="dd-switch">
              <button className={!corrected ? 'active' : ''} disabled={scanning} onClick={() => dd.set({ corrected: false })}>Brutes</button>
              <button className={corrected ? 'active' : ''} disabled={scanning} onClick={() => dd.set({ corrected: true })}>Corrigées</button>
            </div>
          </div>

          {corrected && (
            <>
              <table className="dd-table dd-delta">
                <thead><tr><th>Domaine</th><th>Avant</th><th>Après</th><th>Δ</th></tr></thead>
                <tbody>
                  {comparison.rows.map(r => (
                    <tr key={r.domaine}>
                      <td>{r.domaine}</td><td>{r.avant}</td><td>{r.rangApres === null ? 'exclu' : r.apres}</td>
                      <td className={r.delta < 0 ? 'neg' : ''}>{r.delta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="dd-verdict">
                Le n°1 change : <b>{leaderAvant.domaine} ({leaderAvant.count})</b> → <b>{leaderApres.domaine} ({leaderApres.count})</b>
              </div>
              <div className="dd-proofs">
                <span className="ok">{AUDIT.valides} + {AUDIT.anomalies.length} = {AUDIT.total} ✓</span>
                <span className="ok">Σ Δ = {SUM_DELTA} ✓</span>
              </div>
              <button className="dd-cta" onClick={() => go(3)}>Décider →</button>
            </>
          )}
        </section>
      )}

      {step === 3 && (
        <section className="dd-section" key="s3">
          <p className="dd-label">Quel résultat le musée doit-il afficher ?</p>
          <div className="dd-choices">
            <button className={`dd-choice ok ${form.decision === 'acceptee' ? 'active' : ''}`} onClick={() => setForm({ ...form, decision: 'acceptee' })}>
              <span>✓ Accepter la correction</span><b>{leaderApres.domaine} — {leaderApres.count}</b>
            </button>
            <button className={`dd-choice warn ${form.decision === 'a_verifier' ? 'active' : ''}`} onClick={() => setForm({ ...form, decision: 'a_verifier' })}>
              <span>⚠ Laisser à vérifier</span><b>{leaderAvant.domaine} — {leaderAvant.count}</b>
            </button>
          </div>
          <div className="dd-form">
            <input type="text" placeholder="Votre nom (facultatif)" value={form.auteur} onChange={e => setForm({ ...form, auteur: e.target.value })} />
            <textarea rows={3} placeholder="Motif de la décision (obligatoire)" value={form.motif} onChange={e => setForm({ ...form, motif: e.target.value })} />
          </div>
          {error && <p className="dd-error">{error}</p>}
          <button className="dd-cta" onClick={submit}>🔒 Signer et graver la décision</button>
        </section>
      )}

      {step === 4 && (
        <section className="dd-section" key="s4">
          <span className={`dd-badge ${integrity ? 'ok' : 'warn'}`}>
            {journal.length === 0 ? 'Aucune décision' : integrity ? '🔒 Intégrité vérifiée · chaîne SHA-256' : '⚠ Journal altéré'}
          </span>
          <ol className="dd-timeline">
            {[...journal].reverse().map(e => (
              <li key={e.hash} className={e.decision === 'acceptee' ? 'ok' : 'warn'}>
                <div className="dd-tl-top"><b>{DECISION_LABEL[e.decision]}</b><span>{new Date(e.date).toLocaleString('fr-FR')} · {e.auteur}</span></div>
                <p>« {e.motif} »</p>
                <p className="dd-tl-res">{e.resultatInitial} → {e.resultatCorrige}</p>
                <code>données {e.empreinteDonnees.slice(0, 12)}… · décision {e.hash.slice(0, 12)}…</code>
              </li>
            ))}
          </ol>
          <button className="dd-cta ghost" disabled={!journal.length} onClick={() => exportJournal(journal)}>⬇ Exporter le journal (JSON)</button>
        </section>
      )}
    </aside>
  );
}

export default function DataDetectiveHUD() {
  const inRoom = useDD(s => s.inRoom);
  const flash = useDD(s => s.flash);
  const selectedId = useDD(s => s.selectedId);
  const roomError = useDD(s => s.roomError);

  // Sécurité : le flash ne peut jamais rester affiché plus d'1,5 s
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => dd.set({ flash: false }), 1500);
    return () => clearTimeout(t);
  }, [flash]);

  return (
    <>
      <div className={`dd-flash ${flash ? 'on' : ''}`} aria-hidden="true" />
      {roomError && (
        <button className="dd-toast" onClick={() => dd.set({ roomError: null })}>
          ⚠ Observatoire indisponible : {roomError} <small>(cliquer pour fermer)</small>
        </button>
      )}
      {inRoom && (
        <div className="dd-root">
          <Panel />
          {selectedId != null && <Inspector id={selectedId} />}
          <p className="dd-help">🖱 Survolez / cliquez un cube de données pour l'inspecter</p>
        </div>
      )}
    </>
  );
}
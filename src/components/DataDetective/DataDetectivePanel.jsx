import { useMemo, useState, useEffect } from 'react';
import data from './data/innovations.json';
import { runAudit, UNCLASSIFIED } from './lib/ranking.js';
import { YEAR_MIN, YEAR_MAX } from './lib/quality.js';
import { loadJournal, addDecision, verifyJournal, exportJournal } from './lib/journal.js';
import './DataDetective.css';

const TYPE_LABEL = { doublon: 'Doublon', incoherent: 'Incohérence', manquant: 'Donnée manquante' };
const DECISION_LABEL = { acceptee: '✔ Correction acceptée', a_verifier: '⚠ Laissée à vérifier' };
const STEPS = ['Résultat', '1. Source & règle', '2. Rejouer', '3. Décider', 'Journal'];

export default function DataDetectivePanel({ onClose }) {
  const audit = useMemo(() => runAudit(data), []);
  const { comparison } = audit;
  const { leaderAvant, leaderApres } = comparison;

  const [step, setStep] = useState(0);
  const [journal, setJournal] = useState(loadJournal);
  const [integrity, setIntegrity] = useState(true);
  const [domain, setDomain] = useState(leaderAvant.domaine);
  const [corrected, setCorrected] = useState(false);
  const [form, setForm] = useState({ decision: 'acceptee', motif: '', auteur: '' });
  const [error, setError] = useState('');

  useEffect(() => { verifyJournal(journal).then(setIntegrity); }, [journal]);

  const last = journal.at(-1);
  const accepted = last?.decision === 'acceptee';
  const shown = accepted ? audit.after : audit.before; // le résultat affiché dépend de la décision
  const anomalyIds = new Set(audit.anomalies.map(a => a.id));
  const domainRows = data.filter(r => (r.domaine?.trim() || UNCLASSIFIED) === domain);
  const sumDelta = comparison.rows.reduce((s, r) => s + r.delta, 0);

  const submit = async () => {
    try {
      setError('');
      setJournal(await addDecision({ ...form, audit, sourceRows: data }));
      setForm(f => ({ ...f, motif: '' }));
      setStep(4);
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="dd-overlay" onKeyDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      <div className="dd-panel" role="dialog" aria-label="Data Detective">
        <header>
          <h2>🔍 Data Detective</h2>
          <button onClick={onClose} aria-label="Fermer">✕</button>
        </header>

        <nav className="dd-tabs">
          {STEPS.map((s, i) => (
            <button key={s} className={i === step ? 'active' : ''} onClick={() => setStep(i)}>{s}</button>
          ))}
        </nav>

        {step === 0 && (
          <section>
            <p className="dd-kicker">Salle « Palmarès des domaines 2006–2046 »</p>
            <div className="dd-plaque">
              <span>🏆 Domaine le plus innovant</span>
              <strong>{shown[0].domaine} — {shown[0].count} réussites</strong>
              <span className={`dd-badge ${accepted ? 'ok' : last ? 'warn' : 'neutral'}`}>
                {accepted ? '✔ Données corrigées' : last ? '⚠ Anomalie laissée à vérifier' : '? Non vérifié'}
              </span>
            </div>
            <ol className="dd-rank">
              {shown.map(e => <li key={e.domaine}><span>{e.rang}. {e.domaine}</span><b>{e.count}</b></li>)}
            </ol>
            <button className="dd-cta" onClick={() => setStep(1)}>Peut-on faire confiance à ce résultat ? →</button>
          </section>
        )}

        {step === 1 && (
          <section>
            <h3>Règle de calcul</h3>
            <pre className="dd-rule">
{`score(domaine) = nombre d'innovations du domaine
classement      = tri décroissant du score (égalité → même rang)
source          = innovations.json (${audit.total} lignes)`}
            </pre>
            <label>Voir les lignes sources du domaine :
              <select value={domain} onChange={e => setDomain(e.target.value)}>
                {audit.before.map(e => <option key={e.domaine}>{e.domaine}</option>)}
              </select>
            </label>
            <table className="dd-table">
              <thead><tr><th>#</th><th>Innovation</th><th>Année</th><th>Statut</th><th>Source</th></tr></thead>
              <tbody>
                {domainRows.map(r => (
                  <tr key={r.id} className={anomalyIds.has(r.id) ? 'dd-bad' : ''}>
                    <td>{r.id}</td><td>{r.nom}</td><td>{r.annee}</td><td>{r.statut}</td><td>{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="dd-hint">
              {domain} = {domainRows.length} lignes → score affiché {domainRows.length}. Lignes en rouge = suspectes.
            </p>
            <button className="dd-cta" onClick={() => setStep(2)}>Rejouer le contrôle →</button>
          </section>
        )}

        {step === 2 && (
          <section>
            <h3>Anomalies détectées ({audit.anomalies.length})</h3>
            <ul className="dd-anoms">
              {audit.anomalies.map(a => (
                <li key={a.id}><b>{TYPE_LABEL[a.type]}</b> — #{a.id} « {a.ligne.nom} » : {a.regle}</li>
              ))}
            </ul>
            <p className="dd-hint">
              Règles : domaine non vide · année ∈ [{YEAR_MIN}–{YEAR_MAX}] · pas de doublon (nom normalisé + année)
            </p>
            <button className="dd-cta" onClick={() => setCorrected(c => !c)}>
              {corrected ? '↺ Revenir aux données brutes' : '▶ Rejouer le calcul sans les anomalies'}
            </button>

            {corrected && (
              <>
                <table className="dd-table">
                  <thead><tr><th>Domaine</th><th>Avant</th><th>Après</th><th>Δ</th><th>Rang</th></tr></thead>
                  <tbody>
                    {comparison.rows.map(r => (
                      <tr key={r.domaine}>
                        <td>{r.domaine}</td><td>{r.avant}</td><td>{r.apres}</td>
                        <td className={r.delta < 0 ? 'dd-delta-neg' : ''}>{r.delta > 0 ? `+${r.delta}` : r.delta}</td>
                        <td>{r.rangAvant} → {r.rangApres ?? 'exclu'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className={`dd-verdict ${comparison.leaderChange ? 'warn' : ''}`}>
                  {comparison.leaderChange
                    ? `⚠ Le n°1 change : ${leaderAvant.domaine} (${leaderAvant.count}) → ${leaderApres.domaine} (${leaderApres.count})`
                    : '✔ Le n°1 ne change pas'}
                </p>
                <p className="dd-hint">
                  Contrôle : {audit.valides} valides + {audit.anomalies.length} anomalies = {audit.total} lignes · Σ Δ = {sumDelta}
                </p>
                <button className="dd-cta" onClick={() => setStep(3)}>Décider →</button>
              </>
            )}
          </section>
        )}

        {step === 3 && (
          <section>
            <h3>Votre décision</h3>
            <p>Initial : <b>{leaderAvant.domaine} ({leaderAvant.count})</b> · Corrigé : <b>{leaderApres.domaine} ({leaderApres.count})</b></p>
            <label className="dd-radio">
              <input type="radio" checked={form.decision === 'acceptee'}
                onChange={() => setForm({ ...form, decision: 'acceptee' })} />
              {' '}Accepter la correction (afficher {leaderApres.domaine})
            </label>
            <label className="dd-radio">
              <input type="radio" checked={form.decision === 'a_verifier'}
                onChange={() => setForm({ ...form, decision: 'a_verifier' })} />
              {' '}Laisser l'anomalie à vérifier (garder {leaderAvant.domaine} avec avertissement)
            </label>
            <input type="text" placeholder="Votre nom (facultatif)" value={form.auteur}
              onChange={e => setForm({ ...form, auteur: e.target.value })} />
            <textarea rows={3} placeholder="Motif (obligatoire)" value={form.motif}
              onChange={e => setForm({ ...form, motif: e.target.value })} />
            {error && <p className="dd-error">{error}</p>}
            <button className="dd-cta" onClick={submit}>Enregistrer la décision</button>
          </section>
        )}

        {step === 4 && (
          <section>
            <h3>Journal des décisions ({journal.length})</h3>
            <span className={`dd-badge ${integrity ? 'ok' : 'warn'}`}>
              {journal.length === 0 ? 'Aucune décision' : integrity ? '🔒 Intégrité vérifiée (chaîne SHA-256)' : '⚠ Journal altéré'}
            </span>
            <ul className="dd-journal">
              {[...journal].reverse().map(e => (
                <li key={e.hash}>
                  <b>{new Date(e.date).toLocaleString('fr-FR')}</b> — {e.auteur} — {DECISION_LABEL[e.decision]}<br />
                  Motif : « {e.motif} »<br />
                  Résultat : {e.resultatInitial} → {e.resultatCorrige}<br />
                  <code>données {e.empreinteDonnees.slice(0, 12)}… · entrée {e.hash.slice(0, 12)}…</code>
                </li>
              ))}
            </ul>
            <button className="dd-cta" disabled={!journal.length} onClick={() => exportJournal(journal)}>
              ⬇ Exporter le journal (JSON)
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
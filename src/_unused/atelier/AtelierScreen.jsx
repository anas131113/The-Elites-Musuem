import { useEffect, useMemo, useReducer, useState } from 'react';
import { Html } from '@react-three/drei';
import { THEME_2046 } from '../config/theme2046';
import { PHASE, createInitialState, roomReducer } from '../rooms/docagent/state/roomMachine.js';
import { AGENT_STATUS, deriveAgentStates } from '../rooms/docagent/agents/agentDefs.js';
import { useAnalysis } from '../rooms/docagent/agents/useAnalysis.js';
import { DocumentPanel } from '../rooms/docagent/ui/DocumentPanel.jsx';
import docStyles from '../rooms/docagent/ui/room.module.css';
import { createAtelierClient, fetchDocAgentStatus } from './atelierClient';
import { SAMPLE_TEXT, curatorFields, museumProblems, museumLabel, exportJson, exportMarkdown } from './museum';
import { announce } from '../escape/escapeStore';
import '../styles/AtelierScreen.scss';

/**
 * The DocAgent screen on the curator's desk (drei <Html transform occlude>).
 * Left: the teammate's DocumentPanel (write / analyse / accept-refuse /
 * download), driven by her state machine and her useAnalysis hook.
 * Right: live status of her 5 agents, then the museum results
 * (fields, problems, label, summary, export).
 * Reports the running agents to the 3D wall stations through onAgents.
 */
const [PX_W, PX_H] = THEME_2046.atelier.screenPx;
const DISTANCE_FACTOR = (400 * THEME_2046.atelier.screenWidth) / PX_W;
const TABS = [
    ['fields', 'Fiche'],
    ['problems', 'Problèmes'],
    ['label', 'Cartel'],
    ['summary', 'Résumé'],
    ['export', 'Export'],
];
const STATUS_TEXT = { pending: 'en attente', active: 'au travail…', done: 'terminé' };
const SEVERITY = { critical: 'Critique', warning: 'Attention', info: 'Info' };

const modeLabel = (mode) => {
    if (!mode) return 'Vérification du serveur…';
    if (mode.kind === 'ai') return `Mode IA · ${mode.provider} ${mode.model}`;
    if (mode.kind === 'mixed') return `Mode mixte · ${mode.aiAgents ?? '?'}/${mode.total ?? 5} agents IA, le reste en règles locales`;
    return 'Mode local · règles, sans IA';
};
const localReason = {
    nokey: "Aucune clé d'IA sur le serveur.",
    server: 'Serveur des agents indisponible ou trop lent.',
    'ai-failed': "L'IA n'a pas répondu (clé refusée ou panne) : règles locales utilisées.",
};

const removedText = (r) => {
    if (!r) return '';
    const parts = [];
    if (r.emails) parts.push(`${r.emails} e-mail${r.emails > 1 ? 's' : ''}`);
    if (r.phones) parts.push(`${r.phones} téléphone${r.phones > 1 ? 's' : ''}`);
    if (r.links) parts.push(`${r.links} lien${r.links > 1 ? 's' : ''} privé${r.links > 1 ? 's' : ''}`);
    if (r.names) parts.push(`${r.names} nom${r.names > 1 ? 's' : ''}`);
    return parts.length ? ` (${parts.join(', ')})` : ' (rien à retirer)';
};

const AtelierScreen = ({ position, occlude, reducedMotion, onAgents, onLeaveDesk, onExitMuseum, onFocusScreen }) => {
    const [state, dispatch] = useReducer(roomReducer, '', createInitialState);
    const { phase } = state;
    const [mode, setMode] = useState(null);      // last known mode (status or run)
    const [privacy, setPrivacy] = useState(null); // what the server removed
    const [tab, setTab] = useState('problems'); // first tab shown after an analysis
    const [showHow, setShowHow] = useState(false);

    // What the server can do (AI key or not), before the first analysis
    useEffect(() => {
        let alive = true;
        fetchDocAgentStatus().then((s) => {
            if (alive) setMode(s.ai ? { kind: 'ai', provider: s.provider, model: s.model } : { kind: 'local', reason: s.reason });
        });
        return () => { alive = false; };
    }, []);

    const client = useMemo(() => createAtelierClient({ onMode: setMode, onPrivacy: setPrivacy }), []);
    useAnalysis({ phase, submitted: state.submitted, client, reducedMotion, dispatch, onAgent: () => {} });

    // Her 3D room revealed the result after the text animation; here: a short pause
    useEffect(() => {
        if (phase !== PHASE.FINISHING) return undefined;
        const t = setTimeout(() => dispatch({ type: 'REVEAL' }), reducedMotion ? 0 : 500);
        return () => clearTimeout(t);
    }, [phase, reducedMotion]);

    useEffect(() => {
        if (phase === PHASE.REVIEW) {
            announce('Analyse terminée. Résultats : fiche, problèmes, cartel, résumé et export.');
        }
    }, [phase]);

    const agents = useMemo(() => deriveAgentStates(state.agentSteps), [state.agentSteps]);
    useEffect(() => { onAgents?.(phase === PHASE.EDITING ? null : agents); }, [agents, phase, onAgents]);

    const review = phase === PHASE.REVIEW && state.result;
    const fields = useMemo(() => (review ? curatorFields(state.result, state.submitted) : null), [review, state.result, state.submitted]);
    const problems = useMemo(() => (review ? museumProblems(state.result, state.submitted) : []), [review, state.result, state.submitted]);
    const label = review ? museumLabel(state) : null;

    const loadSample = () => {
        if (phase !== PHASE.EDITING) return;
        if (state.entry === 'choose') dispatch({ type: 'START_WRITING' });
        dispatch({ type: 'SET_TEXT', text: SAMPLE_TEXT, notice: 'Exemple chargé : cliquez sur « Analyser ».' });
    };

    const aiMode = mode && mode.kind !== 'local';

    return (
        <Html transform occlude={occlude} position={position} distanceFactor={DISTANCE_FACTOR} zIndexRange={[60, 0]} className="atelier-screen-anchor">
            <section className="atelier-screen" style={{ width: PX_W, height: PX_H }} aria-label="DocAgent, l'atelier du conservateur"
                onPointerDown={() => onFocusScreen?.()}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onLeaveDesk(); } }}>
                <header className="atelier-screen__bar">
                    <strong>DocAgent</strong>
                    <span className={`atelier-badge ${mode?.kind === 'ai' ? 'is-ai' : mode?.kind === 'mixed' ? 'is-mixed' : 'is-local'}`} title={mode?.kind === 'local' ? localReason[mode.reason] : undefined}>
                        {modeLabel(mode)}
                    </span>
                    <span className="atelier-screen__spacer" />
                    <button type="button" onClick={loadSample} disabled={phase !== PHASE.EDITING}>Exemple</button>
                    <button type="button" aria-expanded={showHow} onClick={() => setShowHow((v) => !v)}>Comment fonctionne DocAgent ?</button>
                    <button type="button" onClick={onLeaveDesk} title="Échap">⬅ Quitter le bureau</button>
                    <button type="button" onClick={onExitMuseum}>Retour au musée</button>
                </header>

                <p className="atelier-privacy" role="note">
                    🔒 {aiMode
                        ? `Données personnelles retirées avant l'envoi à l'IA${privacy ? removedText(privacy) : ''}. Rien n'est conservé.`
                        : 'Mode local : votre texte ne quitte pas le navigateur. Rien n\'est conservé.'}
                    {mode?.kind === 'local' && mode.reason && mode.reason !== 'nokey' && <em> {localReason[mode.reason]}</em>}
                </p>

                <div className="atelier-screen__body">
                    <div className={`atelier-screen__doc ${docStyles.overlay}`}>
                        <DocumentPanel state={state} dispatch={dispatch} focusRequest={0} />
                    </div>

                    <aside className="atelier-screen__side">
                        {showHow ? (
                            <div className="atelier-how">
                                <h3>Comment fonctionne DocAgent ?</h3>
                                <p><b>5 agents</b>, l'un après l'autre : Analyste (dates, personnes, manques) → Correcteur (fautes) → Vérificateur (contradictions) → Organisateur (structure, titre) → Rédacteur (version finale, résumé).</p>
                                <p><b>Mode IA</b> : chaque agent est un appel à {mode?.provider ?? 'Groq'} ({mode?.model ?? 'modèle par défaut'}). Les réponses sont vérifiées par le serveur ; une réponse invalide est remplacée par les règles locales.</p>
                                <p><b>Mode local</b> : des règles (expressions régulières, listes de mots) dans votre navigateur. Aucune IA, aucun envoi.</p>
                                <p><b>Ce qui est envoyé</b> : uniquement le texte, après retrait côté serveur des e-mails, téléphones, liens privés et noms de personnes privées (contact, signature). <b>Rien n'est stocké</b> : ni le texte ni le résultat.</p>
                                <p><b>Limites</b> : 600 caractères, 5 analyses par minute, 20 s par agent. L'IA peut se tromper : chaque correction est à accepter ou refuser. Un nom privé écrit sans contexte (sans « Contact : ») n'est pas détecté.</p>
                            </div>
                        ) : !review ? (
                            <div className="atelier-agents" aria-live="polite">
                                <h3>Les agents</h3>
                                <ol>
                                    {agents.map((a) => (
                                        <li key={a.id} className={`is-${a.status}`}>
                                            <span className="dot" aria-hidden="true">{a.status === AGENT_STATUS.DONE ? '✓' : ''}</span>
                                            <span className="name">{a.name}</span>
                                            <span className="state">{STATUS_TEXT[a.status]}{a.status === AGENT_STATUS.DONE && a.output?.source && ` · ${a.output.source === 'ai' ? 'IA' : 'règles'}`}</span>
                                            {a.summary && <span className="summary">{a.summary}</span>}
                                        </li>
                                    ))}
                                </ol>
                                {phase === PHASE.EDITING && <p className="muted">Collez un texte sur une invention (ou « Exemple »), puis « Analyser ».</p>}
                            </div>
                        ) : (
                            <div className="atelier-results">
                                <div role="tablist" className="atelier-tabs">
                                    {TABS.map(([id, name]) => (
                                        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                                            {name}{id === 'problems' && problems.length ? ` (${problems.length})` : ''}
                                        </button>
                                    ))}
                                </div>
                                <div role="tabpanel" className="atelier-tabpanel">
                                    {tab === 'fields' && fields && (
                                        <dl>
                                            <dt>Nom</dt><dd>{fields.title}</dd>
                                            <dt>Année</dt><dd>{fields.years.join(', ') || '—'}</dd>
                                            <dt>Inventeurs</dt><dd>{fields.inventors.map((p) => p.name + (p.missingSurname ? ' (nom manquant)' : '')).join(', ') || '—'}</dd>
                                            <dt>Lieux</dt><dd>{fields.places.join(', ') || '—'}</dd>
                                            <dt>Organisations</dt><dd>{fields.organisations.join(', ') || '—'}</dd>
                                        </dl>
                                    )}
                                    {tab === 'problems' && (
                                        problems.length ? (
                                            <ul className="atelier-problems">
                                                {problems.map((p, i) => (
                                                    <li key={i} className={`sev-${p.severity}`}>
                                                        <span className="sev">{SEVERITY[p.severity]}</span>
                                                        <b>{p.label}</b> <span className="muted">· {p.agent}</span>
                                                        <p>{p.detail}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : <p>Aucun problème détecté.</p>
                                    )}
                                    {tab === 'label' && label && (
                                        <article className="atelier-label">
                                            <h4>{label.title}</h4>
                                            <p className="meta">{label.meta}</p>
                                            <p>{label.text}</p>
                                            <p className="muted">Le cartel n'utilise que les corrections acceptées à gauche.</p>
                                        </article>
                                    )}
                                    {tab === 'summary' && (
                                        <div>
                                            <p>{state.result.abstract || '—'}</p>
                                            {state.result.notes?.length > 0 && (<><h4>À vérifier</h4><ul>{state.result.notes.map((n) => <li key={n}>{n}</li>)}</ul></>)}
                                        </div>
                                    )}
                                    {tab === 'export' && (
                                        <div className="atelier-export">
                                            <button type="button" onClick={() => exportJson(state, mode)}>Exporter le catalogue (JSON)</button>
                                            <button type="button" onClick={() => exportMarkdown(state)}>Fiche (Markdown)</button>
                                            <p className="muted">Le fichier est créé dans votre navigateur : rien n'est envoyé.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </aside>
                </div>
            </section>
        </Html>
    );
};

export default AtelierScreen;

import { useEffect, useState } from 'react';
import { SIGN } from '../constants.js';
import { PHASE } from '../state/roomMachine.js';
import { AGENTS, AGENT_STATUS } from '../agents/agentDefs.js';
import { STATION_BY_ID } from '../layout.js';
import { DocumentPanel } from './DocumentPanel.jsx';
import styles from './room.module.css';

/** Height hidden by a virtual keyboard (visualViewport), in px. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

/** Where the visitor is in the journey (1–4). */
function stepOf(state) {
  if (state.phase === PHASE.EDITING) return 1;
  if (state.phase === PHASE.ANALYZING || state.phase === PHASE.FINISHING) return 2;
  if (state.downloaded) return 4;
  return 3;
}

/** The four steps, always visible: the visitor knows what comes next. */
function Stepper({ state, agents }) {
  const current = stepOf(state);
  const done = agents.filter((a) => a.status === AGENT_STATUS.DONE).length;
  const active = agents.find((a) => a.status === AGENT_STATUS.ACTIVE);
  const analysing = state.phase === PHASE.ANALYZING;
  const steps = [
    'Votre texte',
    analysing ? `Analyse ${Math.min(done + 1, AGENTS.length)}/${AGENTS.length}${active ? ` · ${STATION_BY_ID[active.id].word}` : ''}` : 'Analyse',
    'Corrections',
    'Téléchargement',
  ];
  return (
    <ol className={styles.stepper} aria-label="Étapes">
      {steps.map((label, i) => {
        const n = i + 1;
        const status = n < current ? 'done' : n === current ? 'current' : 'todo';
        return (
          <li key={n} className={styles.step} data-status={status} aria-current={status === 'current' ? 'step' : undefined}>
            <span className={styles.stepNum} aria-hidden="true">
              {status === 'done' ? '✓' : n}
            </span>
            <span>
              {label}
              <span className={styles.srOnly}>{status === 'done' ? ' (fait)' : status === 'current' ? ' (en cours)' : ''}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Everything DOM in the room: the document, the caption and the steps. */
export function Overlay({ onExit, caption, live, agents, doc }) {
  const kb = useKeyboardInset();
  const { state } = doc;
  const showDocument = state.phase === PHASE.EDITING || state.phase === PHASE.REVIEW;
  // Open on first display; only the visitor folds or unfolds it. Kept here so
  // it survives the analysis (the document panel is unmounted meanwhile).
  const [docCollapsed, setDocCollapsed] = useState(false);

  return (
    <div className={styles.overlay} style={{ '--kb': `${kb}px` }}>
      <h1 className={styles.srOnly}>{SIGN.text}</h1>

      {onExit && (
        <div className={styles.topLeft}>
          <button type="button" className={styles.ghost} onClick={onExit}>
            ← Quitter la salle
          </button>
        </div>
      )}

      {showDocument && (
        <DocumentPanel
          state={state}
          dispatch={doc.dispatch}
          focusRequest={doc.focusRequest}
          collapsed={docCollapsed}
          onToggle={() => setDocCollapsed((v) => !v)}
        />
      )}

      <div className={styles.bottom}>
        {caption?.text && (
          <p key={caption.text} className={styles.caption} data-alert={caption.alert || undefined}>
            {caption.alert && (
              <span className={styles.alertIcon} aria-hidden="true">
                ⚠
              </span>
            )}
            {caption.alert ? `Alerte : ${caption.text}` : caption.text}
          </p>
        )}
        <Stepper state={state} agents={agents} />
      </div>

      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {live}
      </p>
    </div>
  );
}

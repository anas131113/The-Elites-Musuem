import { useEffect, useState } from 'react';
import { SIGN } from '../constants.js';
import { STATIONS } from '../layout.js';
import { AGENT_STATUS } from '../agents/agentDefs.js';
import { DocumentPanel } from './DocumentPanel.jsx';
import { ICONS } from './icons.jsx';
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

const NAV = [{ id: 'center', word: 'Centre', color: '#ffb347', label: 'Revenir à la table' }, ...STATIONS.map((s) => ({ id: s.id, word: s.word, color: s.color, label: `Station ${s.word} : ${s.sentence}` }))];

/**
 * Everything DOM in the room: the document (centre view), a few buttons over
 * the 3D, the caption line and the navigation bar.
 */
export function Overlay({ onExit, view, running, guiding, hint, caption, runStatuses, live, doc, onGo, onCenter, onGuide }) {
  const kb = useKeyboardInset();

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

      <div className={styles.topRight}>
          <button type="button" className={styles.ghost} onClick={onGuide} disabled={running} aria-pressed={guiding}>
            {guiding ? 'Arrêter la visite' : 'Me guider'}
          </button>
          <button type="button" className={styles.ghost} onClick={onCenter} disabled={running || view === 'center'}>
            Revenir au centre
          </button>
        </div>

      <div className={styles.bottom}>
        {hint && !running && <p className={styles.hint}>Cliquez sur une station ou utilisez ← →</p>}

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

        <nav aria-label="Stations">
            <ul className={styles.bar}>
              {NAV.map((n) => {
                const status = running ? (n.id === 'center' ? null : runStatuses[n.id]) : null;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={styles.pill}
                      style={{ '--accent': n.color }}
                      aria-current={view === n.id ? 'true' : undefined}
                      aria-label={running && status ? `${n.word} : ${status === AGENT_STATUS.DONE ? 'terminé' : status === AGENT_STATUS.ACTIVE ? 'en cours' : 'en attente'}` : n.label}
                      data-run={status ?? undefined}
                      disabled={running}
                      onClick={() => onGo(n.id)}
                    >
                      <span className={styles.pillIcon}>{ICONS[n.id]}</span>
                      <span>{n.word}</span>
                      {status === AGENT_STATUS.DONE && (
                        <span className={styles.check} aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
      </div>

      {view === 'center' && <DocumentPanel state={doc.state} dispatch={doc.dispatch} focusRequest={doc.focusRequest} />}

      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {live}
      </p>
    </div>
  );
}

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { COUNTER_FROM_CHARS, EXAMPLE_TEXT, MAX_TEXT_CHARS, MIN_TEXT_CHARS } from '../constants.js';
import { PHASE, canAnalyze } from '../state/roomMachine.js';
import { AGENT_BY_ID } from '../agents/agentDefs.js';
import { SUGGESTION_TYPES, acceptedReplacement, buildFinalText, countLabel } from '../agents/suggestions.js';
import { readTextFile } from './readTextFile.js';
import styles from './room.module.css';

const STATUS_LABEL = { accepted: 'acceptée', rejected: 'refusée' };

/** Splits the submitted text into plain runs and suggestion marks. */
function segment(text, suggestions) {
  const out = [];
  let cursor = 0;
  for (const s of suggestions) {
    if (s.start < cursor) continue;
    if (s.start > cursor) out.push({ text: text.slice(cursor, s.start) });
    out.push({ suggestion: s });
    cursor = s.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor) });
  return out;
}

function markLabel(s, d) {
  const t = SUGGESTION_TYPES[s.type];
  const change = s.replacement !== null ? ` : « ${s.original} » devient « ${d?.replacement ?? s.replacement} »` : ` : « ${s.original} »`;
  const status = d ? ` (${STATUS_LABEL[d.status]})` : '';
  return `${t.label}${change}${status}. ${s.reason}`;
}

/** The decision bubble for one suggestion: before / after, reason, agent. */
function Bubble({ suggestion: s, decision, position, onDecide, onClose }) {
  const t = SUGGESTION_TYPES[s.type];
  const titleId = useId();
  const answerId = useId();
  const [answer, setAnswer] = useState('');
  const ref = useRef(null);
  const agentName = AGENT_BY_ID[s.agent]?.name ?? s.agent;
  const replacement = decision?.replacement ?? s.replacement;

  useEffect(() => {
    ref.current?.querySelector('input, button')?.focus({ preventScroll: true });
  }, [s.id]);

  const accept = () => onDecide(s.id, 'accepted');
  const answerAccept = () => {
    const a = answer.trim();
    if (a) onDecide(s.id, 'accepted', `${s.original} ${a}`);
  };

  return (
    <div
      ref={ref}
      className={styles.bubble}
      role="dialog"
      aria-labelledby={titleId}
      style={{ left: position.left, top: position.top }}
      data-above={position.above || undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose(true);
        }
      }}
    >
      <p id={titleId} className={styles.bubbleTitle} data-type={s.type}>
        <span aria-hidden="true">{t.icon}</span> {t.label}
        <span className={styles.bubbleAgent}> · {agentName}</span>
      </p>
      {s.replacement !== null || decision?.replacement ? (
        <p className={styles.diff}>
          <del aria-label={`Avant : ${s.original}`}>{s.original || '∅'}</del>
          <span aria-hidden="true"> → </span>
          <ins aria-label={`Après : ${replacement}`}>{replacement || '∅'}</ins>
        </p>
      ) : (
        <p className={styles.diff}>
          <mark className={styles.flagged}>{s.original}</mark>
        </p>
      )}
      <p className={styles.reason}>{s.reason}</p>
      {s.type === 'manque' && !decision && (
        <div className={styles.answer}>
          <label htmlFor={answerId}>{s.question ?? 'Que faut-il ajouter ?'}</label>
          <input
            id={answerId}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                answerAccept();
              }
            }}
            placeholder="Votre réponse"
            maxLength={60}
          />
        </div>
      )}
      <div className={styles.bubbleActions}>
        {decision ? (
          <button type="button" className={styles.ghost} onClick={() => onDecide(s.id, 'pending')}>
            Revenir sur ce choix
          </button>
        ) : (
          <>
            <button type="button" className={styles.ghost} onClick={() => onDecide(s.id, 'rejected')}>
              {s.replacement === null && s.type !== 'manque' ? 'Ignorer' : 'Refuser'}
            </button>
            {s.type === 'manque' ? (
              <button type="button" className={styles.primary} onClick={answerAccept} disabled={!answer.trim()}>
                Ajouter
              </button>
            ) : (
              s.replacement !== null && (
                <button type="button" className={styles.primary} onClick={accept}>
                  Accepter
                </button>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The document, centred in the room: a real text the visitor edits, then
 * reviews with the agents' suggestions inline.
 */
export function DocumentPanel({ state, dispatch, focusRequest }) {
  const { phase, text, submitted, suggestions, decisions, past, future, error, notice } = state;
  const editing = phase === PHASE.EDITING;
  const review = phase === PHASE.REVIEW;
  const fieldId = useId();
  const statusId = useId();
  const fileRef = useRef(null);
  const areaRef = useRef(null);
  const bodyRef = useRef(null);
  const [open, setOpen] = useState(null); // { id, left, top, above }
  const [showFinal, setShowFinal] = useState(false);

  // Focus the text when asked (table click, Enter at the centre).
  useEffect(() => {
    if (focusRequest && editing) areaRef.current?.focus({ preventScroll: true });
  }, [focusRequest, editing]);

  useEffect(() => {
    if (!review) {
      setOpen(null);
      setShowFinal(false);
    }
  }, [review]);

  // Auto-grow up to the panel; the panel never scrolls the page.
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
  }, [text, editing]);

  const final = useMemo(() => buildFinalText(submitted, suggestions, decisions), [submitted, suggestions, decisions]);
  const segments = useMemo(() => segment(submitted, suggestions), [submitted, suggestions]);
  const openSuggestion = suggestions.find((s) => s.id === open?.id) ?? null;

  const openBubble = useCallback((id, target) => {
    const body = bodyRef.current;
    if (!body) return;
    const b = body.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const width = Math.min(340, b.width - 16);
    const left = Math.min(Math.max(8, r.left - b.left + r.width / 2 - width / 2), b.width - width - 8);
    const above = r.bottom - b.top > b.height * 0.55;
    const top = above ? r.top - b.top - 8 : r.bottom - b.top + 8;
    setOpen({ id, left, top, above, target });
  }, []);

  const closeBubble = useCallback(
    (refocus) => {
      const t = open?.target;
      setOpen(null);
      if (refocus) t?.focus?.({ preventScroll: true });
    },
    [open],
  );

  const onDecide = (id, status, replacement) => {
    dispatch({ type: 'DECIDE', id, status, replacement });
    if (status !== 'pending') closeBubble(true);
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { text: content, truncated } = await readTextFile(file, MAX_TEXT_CHARS);
      dispatch({
        type: 'SET_TEXT',
        text: content,
        notice: truncated ? `Le fichier dépasse ${MAX_TEXT_CHARS} caractères : seul le début a été importé.` : `« ${file.name} » importé.`,
      });
    } catch (err) {
      dispatch({ type: 'SET_TEXT', text, notice: err.message });
    }
  };

  const n = text.trim().length;
  const ready = canAnalyze(text);
  const status = review ? countLabel(suggestions, decisions) : phase === PHASE.ANALYZING ? 'Analyse en cours…' : null;

  return (
    <section
      className={styles.doc}
      aria-label="Document"
      aria-busy={phase === PHASE.ANALYZING}
      onKeyDown={(e) => {
        if (!review || !(e.ctrlKey || e.metaKey)) return;
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          dispatch({ type: e.shiftKey ? 'REDO' : 'UNDO' });
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          dispatch({ type: 'REDO' });
        }
      }}
    >
      <header className={styles.docHeader}>
        <label htmlFor={editing ? fieldId : undefined} className={styles.docTitle}>
          {editing ? 'Votre texte' : showFinal ? 'Version finale' : 'Suggestions dans le texte'}
        </label>
        {status && (
          <p id={statusId} className={styles.docStatus} aria-live="polite">
            {phase === PHASE.ANALYZING && <span className={styles.spinner} aria-hidden="true" />}
            {status}
          </p>
        )}
        {editing && text.length >= COUNTER_FROM_CHARS && (
          <span className={styles.docCount}>
            {text.length} / {MAX_TEXT_CHARS}
          </span>
        )}
      </header>

      <div ref={bodyRef} className={styles.docBody}>
        {editing ? (
          <textarea
            ref={areaRef}
            id={fieldId}
            className={styles.docText}
            value={text}
            maxLength={MAX_TEXT_CHARS}
            placeholder="Collez ou écrivez votre texte"
            onChange={(e) => dispatch({ type: 'SET_TEXT', text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready) {
                e.preventDefault();
                dispatch({ type: 'ANALYZE' });
              }
            }}
          />
        ) : showFinal ? (
          <p className={styles.docRendered}>{final}</p>
        ) : (
          <p className={styles.docRendered}>
            {segments.map((seg, i) => {
              if (!seg.suggestion) return <span key={i}>{seg.text}</span>;
              const s = seg.suggestion;
              const d = decisions[s.id];
              const t = SUGGESTION_TYPES[s.type];
              const shown = d?.status === 'accepted' ? acceptedReplacement(s, d) : s.original;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={styles.mark}
                  data-type={t.className}
                  data-status={d?.status ?? 'pending'}
                  aria-label={markLabel(s, d)}
                  aria-expanded={open?.id === s.id}
                  disabled={!review}
                  onClick={(e) => (open?.id === s.id ? closeBubble(false) : openBubble(s.id, e.currentTarget))}
                >
                  {shown || ' '}
                  {!d && (
                    <sup className={styles.markIcon} aria-hidden="true">
                      {t.icon}
                    </sup>
                  )}
                </button>
              );
            })}
          </p>
        )}
        {openSuggestion && review && !showFinal && (
          <Bubble
            suggestion={openSuggestion}
            decision={decisions[openSuggestion.id]}
            position={open}
            onDecide={onDecide}
            onClose={closeBubble}
          />
        )}
      </div>

      {(error || notice) && (
        <p className={error ? styles.error : styles.notice} role={error ? 'alert' : 'status'}>
          {error ?? notice}
        </p>
      )}

      <footer className={styles.docActions}>
        {editing && (
          <>
            <input ref={fileRef} type="file" accept=".txt,.md,text/plain,text/markdown" hidden onChange={onImport} />
            <button type="button" className={styles.ghost} onClick={() => fileRef.current?.click()}>
              Importer un fichier
            </button>
            {text !== EXAMPLE_TEXT && (
              <button type="button" className={styles.link} onClick={() => dispatch({ type: 'SET_TEXT', text: EXAMPLE_TEXT })}>
                Remettre l’exemple
              </button>
            )}
            <span className={styles.spacer} />
            {!ready && n < MIN_TEXT_CHARS && (
              <span className={styles.docHint}>{n === 0 ? 'Collez ou écrivez un texte' : `Encore ${MIN_TEXT_CHARS - n} caractères`}</span>
            )}
            <button type="button" className={styles.primary} disabled={!ready} onClick={() => dispatch({ type: 'ANALYZE' })}>
              Analyser
            </button>
          </>
        )}
        {phase === PHASE.ANALYZING && (
          <>
            <span className={styles.spacer} />
            <button type="button" className={styles.ghost} onClick={() => dispatch({ type: 'CANCEL' })}>
              Arrêter l’analyse
            </button>
          </>
        )}
        {review && (
          <>
            <button type="button" className={styles.icon} onClick={() => dispatch({ type: 'UNDO' })} disabled={!past.length} aria-label="Annuler le dernier choix" title="Annuler (Ctrl+Z)">
              ↶
            </button>
            <button type="button" className={styles.icon} onClick={() => dispatch({ type: 'REDO' })} disabled={!future.length} aria-label="Rétablir" title="Rétablir (Ctrl+Y)">
              ↷
            </button>
            <button type="button" className={styles.ghost} aria-pressed={showFinal} onClick={() => setShowFinal((v) => !v)}>
              Version finale
            </button>
            <span className={styles.spacer} />
            <button type="button" className={styles.ghost} onClick={() => dispatch({ type: 'DECIDE_ALL', status: 'rejected' })}>
              Tout refuser
            </button>
            <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'DECIDE_ALL', status: 'accepted' })}>
              Tout accepter
            </button>
            <button type="button" className={styles.ghost} onClick={() => dispatch({ type: 'EDIT', text: final })}>
              Modifier le texte
            </button>
          </>
        )}
      </footer>
    </section>
  );
}

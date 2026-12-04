import { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { THEME_2046 } from '../config/theme2046';
import { useEscape, takeHint, applyServerResult, announce } from './escapeStore';
import { submitAnswer } from './escapeApi';
import '../styles/CyberTerminal.scss';

/**
 * Live terminal screen in a Cyber room alcove: drei <Html transform occlude>
 * so it has real inputs. The server decides if the answer is right
 * (escapeApi → functions/api/escape/submit.js).
 */
const SCREEN_W = 1.25;      // metres (matches the Monitor in CyberRoom)
const CONTENT_PX = 680;     // CSS width of the terminal
// drei Html transform: 1 unit = 400 / distanceFactor px
const DISTANCE_FACTOR = (400 * SCREEN_W) / CONTENT_PX;
const PENALTY = THEME_2046.escape.hintPenaltySec;

const messages = {
    correct: { cls: 'ok', text: '✔ Bonne réponse : porte suivante déverrouillée.' },
    wrong: { cls: 'err', text: '✖ Mauvaise réponse. Réessayez.' },
    order: { cls: 'err', text: "Résolvez d'abord l'énigme précédente." },
    run: { cls: 'err', text: 'Partie expirée : rechargez la page pour recommencer.' },
    offline: { cls: 'err', text: 'Serveur indisponible. En local, lancez : npm run dev:full' },
    network: { cls: 'err', text: 'Connexion impossible. Vérifiez votre réseau.' },
    server: { cls: 'err', text: 'Erreur du serveur. Réessayez dans un instant.' },
};

const CyberTerminal = ({ puzzle, position, occlude, onBack }) => {
    const hintsUsed = useEscape((s) => s.hints[puzzle.id] || 0);
    const solved = useEscape((s) => s.solved.includes(puzzle.id));
    const [answer, setAnswer] = useState('');
    const [msg, setMsg] = useState(solved ? messages.correct : null);
    const [pending, setPending] = useState(false);
    const inputRef = useRef();

    useEffect(() => {
        const t = setTimeout(() => inputRef.current?.focus(), 1400); // after the camera move
        return () => clearTimeout(t);
    }, []);

    const showHint = () => {
        if (hintsUsed >= puzzle.hints.length) return;
        takeHint(puzzle.id, PENALTY);
        announce(`Indice ${hintsUsed + 1} : ${puzzle.hints[hintsUsed]}. Plus ${PENALTY} secondes.`);
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        if (pending || !answer.trim()) return;
        setPending(true);
        const res = await submitAnswer(puzzle.id, answer);
        setPending(false);
        let m;
        if (res.error === 'rate') m = { cls: 'err', text: `Trop d'essais. Réessayez dans ${res.retryAfter} s.` };
        else if (res.error) m = messages[res.error] || messages.server;
        else {
            applyServerResult(res);
            m = res.correct ? messages.correct : messages.wrong;
        }
        setMsg(m);
        announce(m.text);
    };

    return (
        <Html
            transform
            occlude={occlude}
            position={position}
            distanceFactor={DISTANCE_FACTOR}
            zIndexRange={[60, 0]}
            className="cyber-terminal-anchor"
        >
            <section className="cyber-terminal" style={{ width: CONTENT_PX }} aria-label={`Terminal : ${puzzle.title}`}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onBack(); } }}>
                <header>
                    <span className="tag">PORTE {puzzle.id} · {puzzle.tag}</span>
                    <h2>{puzzle.title}</h2>
                </header>

                <p className="statement">{puzzle.statement}</p>

                <h3>📥 Fichiers fournis</h3>
                {puzzle.files.length ? (
                    <ul className="files">
                        {puzzle.files.map((f) => (
                            <li key={f.href}><a href={f.href} download target="_blank" rel="noreferrer">{f.label}</a></li>
                        ))}
                    </ul>
                ) : (
                    <p className="muted">{puzzle.filesNote}</p>
                )}

                <div className="hints">
                    <button type="button" onClick={showHint} disabled={hintsUsed >= puzzle.hints.length}>
                        💡 Indice ({hintsUsed}/{puzzle.hints.length}) · +{PENALTY} s
                    </button>
                    <ol>
                        {puzzle.hints.slice(0, hintsUsed).map((h) => <li key={h}>{h}</li>)}
                    </ol>
                </div>

                <form onSubmit={onSubmit} className="answer">
                    <label htmlFor={`answer-${puzzle.id}`}>Réponse</label>
                    <input
                        id={`answer-${puzzle.id}`}
                        ref={inputRef}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder={puzzle.placeholder}
                        autoComplete="off"
                        spellCheck={false}
                        disabled={solved}
                    />
                    <button type="submit" disabled={pending || solved}>{pending ? '…' : 'Valider'}</button>
                </form>

                <p className={`result ${msg?.cls || ''}`} role="status">{msg?.text || ' '}</p>

                <button type="button" className="back" onClick={onBack}>⬅ Retour à la salle</button>
            </section>
        </Html>
    );
};

export default CyberTerminal;

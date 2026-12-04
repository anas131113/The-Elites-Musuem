import { useEffect, useRef } from 'react';
import { useAchievements } from '../../context/AchievementsContext';

/**
 * SALLE CYBER, after the 1337 keypad: the team's Cyber Escape page
 * (public/cyber-escape/, unchanged) in a same-origin iframe, so its CSS and
 * three.min.js stay isolated. A new iframe = a new page load = a fresh run on
 * the server (functions/cyber-escape/index.js): every opening starts from zero.
 *
 * One exit: « ⬅ Retour au couloir » (+ Esc, their page doesn't use it).
 * Victory: when their page shows the flag (their <code class="flag">), the
 * museum's « Gardien de la Mémoire » achievement unlocks. Read from outside,
 * no change in their code.
 */
const CyberEscapeFrame = ({ onExit }) => {
    const frameRef = useRef(null);
    const { unlockAchievement } = useAchievements();
    const exitRef = useRef(onExit);
    const unlockRef = useRef(unlockAchievement);
    useEffect(() => { exitRef.current = onExit; unlockRef.current = unlockAchievement; });

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') exitRef.current?.(); };
        window.addEventListener('keydown', onKey);
        const frame = frameRef.current;
        let observer;
        let win;
        const onLoad = () => {
            try {
                win = frame.contentWindow;
                win.addEventListener('keydown', onKey); // keys typed inside their page
                const doc = frame.contentDocument;
                const check = () => {
                    if (doc.querySelector('code.flag')) {
                        unlockRef.current?.('gardien_memoire');
                        observer?.disconnect();
                    }
                };
                observer = new MutationObserver(check);
                observer.observe(doc.body, { childList: true, subtree: true });
                check();
                frame.focus();
            } catch { /* not same-origin (should not happen): Esc on the museum side still works */ }
        };
        frame.addEventListener('load', onLoad);
        return () => {
            window.removeEventListener('keydown', onKey);
            frame.removeEventListener('load', onLoad);
            try { win?.removeEventListener('keydown', onKey); } catch { /* frame gone */ }
            observer?.disconnect();
        };
    }, []);

    return (
        <div role="dialog" aria-label="Salle Cyber · Cyber Escape"
            style={{ position: 'fixed', inset: 0, zIndex: 2000, background: '#05070d' }}
            onWheel={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
            <iframe ref={frameRef} src="/cyber-escape/" title="Cyber Escape Challenge"
                style={{ width: '100%', height: '100%', border: 0, display: 'block' }} />
            <button type="button" onClick={onExit}
                style={{
                    // just under their top bar (22–76 px), nothing of theirs there
                    position: 'absolute', top: 88, left: 28, zIndex: 1, padding: '6px 12px',
                    font: '600 13px system-ui, sans-serif', color: '#E3EAF3', cursor: 'pointer',
                    background: 'rgba(10,17,32,0.72)', border: '1px solid rgba(184,199,218,0.45)', borderRadius: 999,
                }}>
                ⬅ Retour au couloir
            </button>
        </div>
    );
};

export default CyberEscapeFrame;

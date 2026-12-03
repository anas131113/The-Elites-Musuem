import { useEffect, useState } from 'react';

/**
 * Screen-reader announcements for the Cyber Escape (keypad result, locked
 * door, puzzle results). Visually hidden aria-live region; messages come
 * from announce() in src/escape/escapeStore.js.
 */
const EscapeAnnouncer = () => {
    const [msg, setMsg] = useState('');
    useEffect(() => {
        const on = (e) => {
            setMsg('');
            // re-set on next tick so identical messages are announced again
            setTimeout(() => setMsg(e.detail || ''), 30);
        };
        window.addEventListener('escape-announce', on);
        return () => window.removeEventListener('escape-announce', on);
    }, []);
    return (
        <div
            role="status"
            aria-live="assertive"
            style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}
        >
            {msg}
        </div>
    );
};

export default EscapeAnnouncer;

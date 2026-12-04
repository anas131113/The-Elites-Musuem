import { useEffect } from 'react';
import DecathlonRoom from '../../chameleon/rooms/decathlon/DecathlonRoom.jsx';
// Their entry's global styles + Space Grotesk font (src/chameleon/museum.css): applied
// ONLY while the room is open (they style :root, body, every button…), removed on exit.
import museumCss from '../../chameleon/museum.css?inline';

/**
 * The Caméléon team's room (Decathlon Chameleon Lab 2046), mounted UNCHANGED
 * in the museum's overlay (DefiOverlay.jsx). Their own Canvas: our night mode
 * and post-processing don't reach it. Their Esc is theirs (pointer / cards);
 * the way out is our « ⬅ Retour au couloir » button.
 */
const ChameleonRoom = ({ onExit }) => {
    useEffect(() => {
        const style = document.createElement('style');
        style.dataset.chameleon = '';
        style.textContent = museumCss;
        document.head.appendChild(style);
        return () => {
            style.remove();
            if (document.pointerLockElement) document.exitPointerLock();
            window.speechSynthesis?.cancel();
        };
    }, []);

    const leave = () => {
        if (document.pointerLockElement) document.exitPointerLock();
        onExit();
    };

    return (
        <>
            <DecathlonRoom />
            <div style={{ position: 'fixed', top: 10, left: 10, zIndex: 2147483000, display: 'grid', gap: 2, font: '13px system-ui, sans-serif' }}>
                <button
                    type="button"
                    onClick={leave}
                    style={{ all: 'unset', cursor: 'pointer', padding: '6px 10px', borderRadius: 6, color: '#edf7ff', background: 'rgba(10, 14, 30, 0.55)', border: '1px solid rgba(237, 247, 255, 0.35)' }}
                >
                    ⬅ Retour au couloir
                </button>
                <small style={{ color: 'rgba(237, 247, 255, 0.7)', fontSize: 11, paddingLeft: 4 }}>Échap puis clic</small>
            </div>
        </>
    );
};

export default ChameleonRoom;

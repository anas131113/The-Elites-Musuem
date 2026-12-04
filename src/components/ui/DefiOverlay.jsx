import { Component, Suspense, lazy, useEffect, useRef } from 'react';
import CyberEscapeFrame from './CyberEscapeFrame';
import { useDefiOverlay, closeDefiOverlay } from '../../lib/defiOverlay';
import { watch, setWatchRoom } from '../../museumWatch/monitor';
const WatchRoom = lazy(() => import('../../museumWatch/WatchRoom'));

/**
 * Full-screen layer over the museum for défi apps that run inside it.
 * The DocAgent team's root component is mounted UNCHANGED (apps/docagent),
 * lazy-loaded; its « Quitter la salle » calls onExit → back to the corridor.
 * Keys / wheel stop here so the museum (paused underneath) doesn't move.
 */
const DocAgentApp = lazy(() => import('../../../apps/docagent/src/App.jsx'));
// Caméléon (SALLE DES INVENTIONS): their room, loaded only when the door opens
const ChameleonRoom = lazy(() => import('./ChameleonRoom'));

class DefiErrorBoundary extends Component {
    state = { error: null };
    static getDerivedStateFromError(error) { return { error }; }
    componentDidCatch(error) {
        watch.capture(error, { source:'react', component:this.props.component ?? 'defi-overlay', severity:'critical', type:'ReactRenderError' });
        console.error('[défi overlay]', error);
    }
    render() {
        if (!this.state.error) return this.props.children;
        return (
            <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#fbf3e2', font: '16px system-ui', textAlign: 'center' }}>
                <div>
                    <p>Cette salle n'a pas pu s'ouvrir.</p>
                    <button type="button" onClick={this.props.onExit} style={{ padding: '10px 18px', borderRadius: 999, font: '600 15px system-ui' }}>
                        ← Retour au couloir
                    </button>
                </div>
            </div>
        );
    }
}

const isTyping = (el) => el?.closest?.('input, textarea, select, [contenteditable="true"]');

const DefiOverlay = () => {
    const open = useDefiOverlay();
    const ref = useRef(null);
    // Focus the layer so keys go to it (not to the museum's window shortcuts)
    useEffect(() => { if (open) ref.current?.focus(); }, [open]);
    useEffect(() => {
        if (open) setWatchRoom({ logs:'logs',chameleon:'gallery',docagent:'studio',escape:'contact' }[open]);
        return () => { if (open) setWatchRoom(); };
    }, [open]);
    if (open === 'logs') {
        return <DefiErrorBoundary onExit={closeDefiOverlay} component="museum-watch-room">
            <Suspense fallback={<p role="status">Loading Museum Watch…</p>}><WatchRoom onExit={closeDefiOverlay} /></Suspense>
        </DefiErrorBoundary>;
    }
    if (open === 'escape') {
        // SALLE CYBER, after the 1337 keypad: their Cyber Escape page (public/cyber-escape/) in an iframe
        return <DefiErrorBoundary onExit={closeDefiOverlay} component="cyber-escape-frame">
            <CyberEscapeFrame onExit={closeDefiOverlay} />
        </DefiErrorBoundary>;
    }
    if (open === 'chameleon') {
        // Their room listens to keys / wheel on window itself: nothing is stopped here;
        // the museum's own input is off while it's open (Experience.jsx: scrollEnabled).
        return (
            <div role="dialog" aria-label="Salle des Inventions · Caméléon"
                style={{ position: 'fixed', inset: 0, zIndex: 2000, background: '#151b46' }}>
                <DefiErrorBoundary onExit={closeDefiOverlay}>
                    <Suspense fallback={null}>
                        <ChameleonRoom onExit={closeDefiOverlay} />
                    </Suspense>
                </DefiErrorBoundary>
            </div>
        );
    }
    if (open !== 'docagent') return null;
    return (
        <div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-label="Atelier du Conservateur · DocAgent"
            style={{ position: 'fixed', inset: 0, zIndex: 2000, background: '#03050c', outline: 'none' }}
            onKeyDown={(e) => {
                e.stopPropagation(); // museum shortcuts stay off while the overlay is open
                // Esc = Quitter la salle (her decision bubble handles its own Esc first)
                if (e.key === 'Escape' && !e.defaultPrevented && !isTyping(e.target)) closeDefiOverlay();
            }}
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
        >
            <DefiErrorBoundary onExit={closeDefiOverlay}>
                <Suspense fallback={null}>
                    <DocAgentApp onExit={closeDefiOverlay} />
                </Suspense>
            </DefiErrorBoundary>
        </div>
    );
};

export default DefiOverlay;

import { useEffect, useRef } from 'react';
import './DefiPanel.scss';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * DefiPanel — reusable full-screen 2D panel shown on top of the 3D scene.
 *
 * Accessibility:
 *  - role="dialog" + aria-modal, labelled by its title
 *  - Esc closes, Tab / Shift+Tab stay inside the panel (focus trap)
 *  - focus moves into the panel on open and back to the opener on close
 *  - key / wheel / touch events are stopped here so the 3D scene behind
 *    (which listens on window) does not move while the panel is open
 *
 * Props:
 *  - title:    main heading (e.g. "Opération Mémoire Effacée")
 *  - subtitle: small line above the title (e.g. the défi name)
 *  - onClose:  called on Esc, on the close button and on a backdrop click
 *  - children: the panel content
 *  - asPage:   render as a normal page (no backdrop / no close), for /admin/logs
 *
 * SHARED FILE: tell the team before changing it.
 */
const DefiPanel = ({ title, subtitle, onClose, children, asPage = false, id = 'defi-panel' }) => {
    const panelRef = useRef(null);
    const openerRef = useRef(null);

    // Move focus into the panel; give it back to the opener when closing
    useEffect(() => {
        if (asPage) return undefined;
        openerRef.current = document.activeElement;
        const first = panelRef.current?.querySelector(FOCUSABLE);
        (first || panelRef.current)?.focus();
        return () => {
            if (openerRef.current && typeof openerRef.current.focus === 'function') openerRef.current.focus();
        };
    }, [asPage]);

    const handleKeyDown = (e) => {
        e.stopPropagation(); // keep corridor / room keyboard controls quiet
        if (asPage) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose?.();
            return;
        }
        if (e.key !== 'Tab') return;
        const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)];
        if (nodes.length === 0) { e.preventDefault(); return; }
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };

    const stop = (e) => e.stopPropagation();
    const titleId = `${id}-title`;

    return (
        <div
            className={`defi-panel-root ${asPage ? 'as-page' : ''}`}
            onKeyDown={handleKeyDown}
            onWheel={stop}
            onTouchStart={stop}
            onTouchMove={stop}
            onPointerDown={stop}
        >
            {!asPage && <div className="defi-backdrop" onClick={onClose} aria-hidden="true" />}
            <section
                ref={panelRef}
                className="defi-panel"
                role={asPage ? 'main' : 'dialog'}
                aria-modal={asPage ? undefined : true}
                aria-labelledby={titleId}
                tabIndex={-1}
            >
                <header className="defi-header">
                    <div>
                        {subtitle && <p className="defi-subtitle">{subtitle}</p>}
                        <h2 id={titleId} className="defi-title">{title}</h2>
                    </div>
                    {!asPage && (
                        <button type="button" className="defi-close" onClick={onClose} aria-label="Fermer le panneau">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
                        </button>
                    )}
                </header>
                <div className="defi-body">{children}</div>
            </section>
        </div>
    );
};

export default DefiPanel;

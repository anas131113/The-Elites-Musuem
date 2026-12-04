import { useEscape } from '../../escape/escapeStore';
import { THEME_2046 } from '../../config/theme2046';

/** Black fade between the corridor and the Cyber room (instant with reduced motion via CSS). */
const EscapeFade = () => {
    const fade = useEscape((s) => s.fade);
    return (
        <div
            aria-hidden="true"
            className="escape-fade"
            style={{
                position: 'fixed', inset: 0, zIndex: 120, pointerEvents: fade ? 'auto' : 'none',
                background: THEME_2046.palette.bg, opacity: fade ? 1 : 0,
                transition: `opacity ${THEME_2046.escape.fadeMs}ms ease`,
            }}
        />
    );
};

export default EscapeFade;

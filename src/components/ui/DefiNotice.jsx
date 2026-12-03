import { useEffect, useRef, useState } from 'react';
import { DEFI_NOTICE_EVENT } from '../../lib/defiNavigation';
import '../../styles/DefiNotice.scss';

const SHOW_MS = 2600;

/** Small neon toast: "🚧 Salle en préparation, revenez bientôt". Announced to screen readers. */
const DefiNotice = () => {
    const [notice, setNotice] = useState(null);
    const timer = useRef();

    useEffect(() => {
        const onNotice = (e) => {
            clearTimeout(timer.current);
            setNotice({ room: e.detail?.room || '', key: Date.now() });
            timer.current = setTimeout(() => setNotice(null), SHOW_MS);
        };
        window.addEventListener(DEFI_NOTICE_EVENT, onNotice);
        return () => {
            window.removeEventListener(DEFI_NOTICE_EVENT, onNotice);
            clearTimeout(timer.current);
        };
    }, []);

    return (
        <div className="defi-notice-region" role="status" aria-live="polite">
            {notice && (
                <div className="defi-notice" key={notice.key}>
                    {notice.room && <span className="defi-notice-room">{notice.room}</span>}
                    <span>🚧 Salle en préparation, revenez bientôt</span>
                </div>
            )}
        </div>
    );
};

export default DefiNotice;

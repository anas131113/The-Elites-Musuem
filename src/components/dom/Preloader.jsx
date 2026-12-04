import { useEffect, useRef, useState } from 'react';
import './MuseumEntryLoading.css';

export default function Preloader({ ready, onComplete }) {
    const [visible, setVisible] = useState(true);
    const complete = useRef(onComplete);
    useEffect(() => { complete.current = onComplete; }, [onComplete]);
    useEffect(() => {
        if (!ready) return;
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timeout = setTimeout(() => {
            setVisible(false);
            complete.current?.();
        }, reduce ? 0 : 300);
        return () => clearTimeout(timeout);
    }, [ready]);
    if (!visible) return null;

    return (
        <div className="preloader museum-entry-loading" data-ready={ready} role="status" aria-label="Chargement du musée">
            <span>THE ELITES MUSEUM</span>
            <strong>2046</strong>
            <div className="museum-entry-loading__line" aria-hidden="true" />
        </div>
    );
}

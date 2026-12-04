import { useEffect } from 'react';
import DataDetectiveHUD from './DataDetectiveHUD';
import { useDD } from './store.js';
import './DataDetective.css';

// HUD de l'Observatoire (DOM, au-dessus du Canvas). La salle 3D elle-même vit dans DataDetectiveSign.
export default function DataDetective() {
  const inRoom = useDD(s => s.inRoom);

  // Échap = sortir de l'Observatoire, sans déclencher la navigation du musée
  useEffect(() => {
    if (!inRoom) return;
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        window.dispatchEvent(new CustomEvent('dd:exit'));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [inRoom]);

  return <DataDetectiveHUD />;
}
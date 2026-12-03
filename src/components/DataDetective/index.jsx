import { useState } from 'react';
import DataDetectivePanel from './DataDetectivePanel';

// Point d'entrée : bouton + panneau. Lien direct jury : /#data-detective
export default function DataDetective() {
  const [open, setOpen] = useState(() => window.location.hash === '#data-detective');
  return (
    <>
      <button className="dd-launcher" onClick={() => setOpen(true)}>🔍 Data Detective</button>
      {open && <DataDetectivePanel onClose={() => setOpen(false)} />}
    </>
  );
}
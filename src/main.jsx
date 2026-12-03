import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { applyThemeCssVars } from './config/theme2046'

applyThemeCssVars() // 2046 palette → CSS variables for the 2D UI
import { DEFI_LINKS } from './config/defiLinks'
import ComingSoonPage from './components/dom/ComingSoonPage'

// --- Console Signature ---
if (typeof window !== 'undefined') {
  console.log(
    '%c THE ELITES %c MUSEUM %c',
    'background: #111; color: #fff; padding: 5px 10px; font-weight: bold; border-radius: 3px 0 0 3px;',
    'background: #f33; color: #fff; padding: 5px 10px; font-weight: bold; border-radius: 0 3px 3px 0;',
    'background: transparent'
  );
  console.log(
    "%cBonjour ! %cMusée des réussites de l'Humanité · 2006 → 2046",
    'font-weight: bold; color: #f33; font-size: 14px;',
    'color: #666; font-size: 14px;'
  );
}


// /admin/logs is a standalone 2D page (défi "Logs"). It is checked here, before
// <App /> mounts, because useDocumentMeta rewrites unknown paths to "/".
const isLogsAdmin = /^\/admin\/logs\/?$/.test(window.location.pathname);

// Coming back with the browser's Back button from a défi: the page may be
// restored from the back/forward cache mid-animation, so reload it cleanly.
window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); });

if (isLogsAdmin) {
  // /admin/logs → the Logs défi (src/config/defiLinks.js), or "en préparation"
  if (DEFI_LINKS.logs.url) {
    window.location.replace(DEFI_LINKS.logs.url);
  } else {
    document.title = 'Logs — THE ELITES MUSEUM';
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <ComingSoonPage room={DEFI_LINKS.logs.room} />
      </StrictMode>,
    );
  }
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

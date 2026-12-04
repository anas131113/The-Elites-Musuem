import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { watch, watchBase, setWatchRoom } from './museumWatch/monitor'
import { WatchBoundary } from './museumWatch/Boundary'
import App from './App.jsx'
import { applyThemeCssVars } from './config/theme2046'

applyThemeCssVars() // 2046 palette → CSS variables for the 2D UI
import { DEFI_LINKS } from './config/defiLinks'
import ComingSoonPage from './components/dom/ComingSoonPage'

const WatchRoom = lazy(() => import('./museumWatch/WatchRoom'))
const AdminLogs = lazy(() => import('./components/admin/AdminLogs'))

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

if (/^\/museum-watch\/?$/.test(window.location.pathname)) {
  setWatchRoom('logs');
  createRoot(document.getElementById('root')).render(
    <WatchBoundary collector={watch} component="museum-watch-room">
      <Suspense fallback={<p>Loading Museum Watch…</p>}>
        <WatchRoom onExit={() => window.location.assign('/')} />
      </Suspense>
    </WatchBoundary>,
  );
} else if (isLogsAdmin) {
  // /admin/logs: an EXTERNAL Watch service (http… URL) has its own dashboard → redirect (team's
  // behaviour); with our same-origin service (/api/watch, D1) → our admin view (WATCH_ADMIN_KEY).
  if (/^https?:/.test(watchBase || '')) {
    window.location.replace(watchBase);
  } else if (watchBase) {
    document.title = 'Museum Watch · admin — THE ELITES MUSEUM';
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <Suspense fallback={<p>Chargement…</p>}><AdminLogs /></Suspense>
      </StrictMode>,
    );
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
      <WatchBoundary collector={watch} component="museum-root"><App /></WatchBoundary>
    </StrictMode>,
  );
}

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import viteCompression from 'vite-plugin-compression';
import { generateSeoHtml } from './seo-plugin.js';

// Static pages served from public/ (folder index → index.html), in dev and preview.
const STATIC_PAGES = {
  '/start': '/start/index.html',
  '/start/': '/start/index.html',
};

function rewriteStartPage(req, _res, next) {
  const [pathname, query = ''] = req.url.split('?');

  if (STATIC_PAGES[pathname]) {
    req.url = `${STATIC_PAGES[pathname]}${query ? `?${query}` : ''}`;
  }

  next();
}

function serveStaticStartPage() {
  return {
    name: 'serve-static-start-page',
    configureServer(server) {
      server.middlewares.use(rewriteStartPage);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteStartPage);
    }
  };
}

// Museum Watch (Logs défi): the team's collector + room talk to "<VITE_MUSEUM_WATCH_URL>/api/...".
// Default = our same-origin service in functions/api/watch (Cloudflare D1): no extra server.
process.env.VITE_MUSEUM_WATCH_URL ||= '/api/watch';

// https://vite.dev/config/
export default defineConfig({
  plugins: [serveStaticStartPage(), react(), viteCompression(), generateSeoHtml()],
  // apps/docagent (the DocAgent team's app, mounted in DefiOverlay) uses the
  // museum's single copy of these (two Reacts / Threes would break hooks and the 3D)
  resolve: {
    dedupe: ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei', 'gsap'],
  },
  // Caméléon room (src/chameleon) imports these three addons: pre-bundled so opening
  // the room the first time never makes the dev server re-optimize and reload the page
  optimizeDeps: {
    include: [
      'three/addons/controls/OrbitControls.js',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
    ],
  },
  server: {
    // wrangler's build output (.wrangler/tmp) must not reload the museum page
    watch: { ignored: ['**/.wrangler/**', '**/apps/cyber-escape-flask/**'] },
    proxy: {
      // Cloudflare Pages Functions run by `npm run dev:api` (wrangler, port 8788).
      // If wrangler is not running, answer 503 so the museum still works and
      // the escape terminal shows "Serveur indisponible".
      '/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            console.warn(`[api proxy] functions not reachable on :8788 (${err.code || err.message}). Run "npm run dev:full".`);
            if (res && !res.headersSent && typeof res.writeHead === 'function') {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'api_offline' }));
            }
          });
        },
      },
      // Cyber Escape (their game, functions/_lib/cyber.js): page + clue routes outside /api
      '^/(cyber-escape|admin-fake|sauvegarde-2026\.txt)': { target: 'http://127.0.0.1:8788', changeOrigin: true },
      '/sanity-cdn': {
        target: 'https://cdn.sanity.io',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/sanity-cdn/, '')
      }
    }
  }
})

# Museum Watch 2046

Open the public 3D Logs room at /museum-watch or from the Défis menu. It starts inside. To connect a hallway door, use the route or mount WatchRoom with the hallway return callback. /admin/logs opens the separately authenticated administrator dashboard.

## Configure the museum

1. Deploy the standalone Museum Watch service with persistent SQLite storage and HTTPS.
2. Set `VITE_MUSEUM_WATCH_URL` to its origin at museum build time. Configure the museum origin in the service's `WATCH_ORIGINS`.
3. Set Pages runtime `WATCH_INGEST_URL` to the same service origin and `WATCH_SERVER_KEY` to the service's trusted ingestion key. Use Pages secrets for the key.
4. For a local smoke test, use the Watch service at `http://127.0.0.1:8787`, Vite at `http://127.0.0.1:5174`, and `npm run dev:api` for Cloudflare Functions.

The dashboard collects new errors from this museum once telemetry is configured. Browser capture covers runtime, React, Three.js loading, WebGL, catalogue failures, and instrumented API requests, including Cyber Escape. The Pages middleware records API 5xx responses and uncaught exceptions. DocAgent also reports failures after a streaming response starts. This integration does not backfill GitHub Actions, Cloudflare history, or browser console history. Browser errors raised before collector startup and handled errors in uninstrumented code are outside the capture scope.

Public room panels show sanitized aggregates. Detailed messages, traces, notes, and exports require administrator sign-in. Museum and dashboard event data lives on the service volume. Keep databases, credentials, and raw logs out of Git.

## Version intégrée (THE ELITES MUSEUM)

Their code is unchanged (`src/museumWatch/**`, collector, room, boundary). What the museum adds:

- **Door:** the corridor door **MUSEUM WATCH** (subtitle « Salle de contrôle · logs », slate blue `ROOM_COLORS.logs`, internal id `about`) opens `WatchRoom` in the full-screen overlay (`DefiOverlay.jsx`). The museum's 3D is paused, its scroll and keys are off, and there is no reload or URL change. Their « Return to hallway » button brings the visitor back in front of the door. The map, the ★ menu and the wall guide open it too. `/museum-watch` still works as a standalone page.
- **Service:** the same origin, Cloudflare Pages Functions + **D1**, with no separate server. `VITE_MUSEUM_WATCH_URL` defaults to `/api/watch` (`vite.config.js`), so their collector and room call:

| Route | Who | What |
|---|---|---|
| `POST /api/watch/api/events` | their collector | one record (or ≤ 20). The server sanitizes it again, caps it at 16 KB, allows 120/min per IP, groups repeats per minute, and applies 7-day retention |
| `GET /api/watch/api/public/summary` | their room (polls every 12 s) | their shape: rooms / latest (`category` = type · **likely cause**) / open / critical / errors / activity / components |
| `GET /api/watch/api/stats` | public | per minute (30 min), per component, top causes, `spike` |
| `GET /api/watch/api/events?component=&severity=&room=&type=&source=&q=&from=&to=` | admin | search (`q` = text or exact request id) |
| `GET /api/watch/api/events/:id` | admin | full trace + every event with the same request / correlation id |
| `GET /api/watch/api/live?since=` | admin | **real time**: Server-Sent Events (new events + stats every 2 s) |

- **Server reports:** `functions/api/_middleware.js` (theirs, plus a D1 path) writes API 5xx responses and exceptions straight to D1 with the request's `X-Request-ID`. The browser event and the server event of one failure share that id. Their HTTP path (`WATCH_INGEST_URL` + `WATCH_SERVER_KEY`) is still used when `WATCH_DB` is absent.
- **Admin:** `/admin/logs` (`src/components/admin/AdminLogs.jsx`) has filters, detail, stats, a spike alert and a live feed. The admin types the key, which stays in memory and is sent as `Authorization: Bearer`. `WATCH_ADMIN_KEY` is server-side only: `.dev.vars` locally, a Cloudflare Secret in production.
- **Likely cause:** rule-based (`likelyCause` in `functions/_lib/watch.js`), from type, status, message and file. Example: « Fichier manquant (chemin ou déploiement) ».
- **Privacy:** the server removes emails, Authorization/cookie headers, Bearer/JWT/`gsk_`/`sk-` keys, secret names and the values of the env secrets, sensitive query params, and the Escape answers. Only paths are kept in stacks. A test search of D1 for `gsk_`, `ESCAPE_SECRET`, `CHRONOS`, `INV-2039`, `Authorization`, `Bearer` and the secret values returned 0 hits.

### Cloudflare setup (once)

1. `npx wrangler d1 create museum-watch`, then put the returned id in `wrangler.toml` (`database_id`).
2. Pages → Settings → Bindings: D1 database, variable name `WATCH_DB` → `museum-watch`.
3. `npm run db:migrate:remote` (creates `watch_events` + indexes; `migrations/0001_logs.sql`).
4. Pages → Settings → Variables and Secrets: `WATCH_ADMIN_KEY` as a **Secret** (a long random string).
5. Locally: `npm run db:migrate:local` once, then `npm run dev:full`. Wrangler gives the local D1.

# Architecture — THE ELITES MUSEUM

A hand-drawn 3D museum hub (React + Three.js): an entrance and an infinite corridor whose doors lead to the five défis. **Each défi is a separate project**; the museum only links to it.

```
Browser
 ├─ 3D entrance + corridor (React Three Fiber)   src/components/canvas/**
 ├─ 2D UI (nav, ★ menu, map, toast, a11y)        src/components/ui/**, src/components/dom/**
 ├─ Défi links (one file)                        src/config/defiLinks.js   ← paste URLs here
 └─ Data (static, in the bundle)                 src/data/**
        │  fetch /api/*  (src/lib/api.js, X-Request-Id)
        ▼
Cloudflare Pages Functions                       functions/api/**          ← secrets live here only
```

## Stack

React 19 · Vite 7 · Three.js / React Three Fiber / drei · GSAP · SCSS · Cloudflare Pages (+ Functions). PostHog (analytics) and Web3Forms are optional and off by default.

## Doors → défis

Doors read `src/config/defiLinks.js`. **To plug in a défi, paste its URL there.**

| Door (internal room id) | Displayed name | `DEFI_LINKS` key |
|---|---|---|
| `gallery` | Salle des Inventions | `chameleon` |
| `studio` | Atelier du Conservateur | `docagent` |
| `about` | Museum Watch | `logs` |
| `contact` | Salle Cyber | `escape` |
| — (corridor kiosk, ★ menu, map) | Data Detective | `detective` |

Flow (`src/components/canvas/corridor/DoorSection.jsx`, `src/lib/defiNavigation.js`):

1. Click a door → the camera aligns and the door opens (original animation).
2. URL set → the camera steps into the doorway, then `window.location.assign(url)` (same tab).
3. The **Salle Cyber** (`contact` door) stays locked until the 3D keypad (`src/escape/Keypad3D.jsx`, code on the clue frame); then the door opens the team's Cyber Escape (`public/cyber-escape/`, docs/escape) in the overlay, in a same-origin iframe (`CyberEscapeFrame.jsx`). The ★ menu / map lead to the door, never past the keypad (`src/lib/cyberDoorBridge.js`). The **Atelier du Conservateur** (`studio` door) opens the DocAgent team's app (`apps/docagent/`, docs/docagent) in a full-screen overlay over the museum (`DefiOverlay.jsx`, `overlay: true` in `defiLinks.js`); the museum's Canvas pauses (`frameloop="never"`) and « Quitter la salle » brings the visitor back in front of the door, no reload.
   **Caméléon** (`gallery` door, SALLE DES INVENTIONS): the team's room (`src/chameleon/`, docs/chameleon) in the same overlay (`ChameleonRoom.jsx`, its own Canvas, so night mode / bloom don't touch it); the corridor's scroll / keys / parallax are off while it's open (`Experience.jsx`), and « ⬅ Retour au couloir » closes it (their Esc is kept for pointer lock / cards).
   **Museum Watch** (`about` door, sign MUSEUM WATCH): the Logs team's 3D control room (`src/museumWatch/`, docs/MUSEUM_WATCH.md) in the same overlay (its own Canvas; « Return to hallway » closes it).
   **Data Detective** (no door): their kiosk in the corridor (`src/components/DataDetective/`, `DATA_DETECTIVE.md`) flies the camera to it and teleports into their Observatory (built far from the corridor, x+400); the map / ★ menu trigger the same entry (`kiosk: true`, `src/lib/dataDetectiveBridge.js`). Their materials skip night mode (`DataDetectiveGlue.jsx`); in the Observatory our bloom is off and the original tone mapping / fog are used (`DataDetectiveRenderMode.jsx`).
4. URL empty → `goToDefi()` fires a `defi-notice` event, `DefiNotice.jsx` shows "🚧 Salle en préparation, revenez bientôt" (`role="status"`), the door closes and the camera returns to the corridor.

The same `goToDefi(id)` is used by the map (`NavigationUI.jsx`), deep links (`/gallery`, `/studio`… open that défi once the visitor has entered) and the ★ menu (plain links; "bientôt" when empty). `/admin/logs` (Museum Watch admin) and `/museum-watch` are handled in `src/main.jsx` before `<App />` mounts.

When a visitor comes back with the Back button, `main.jsx` reloads pages restored from the back/forward cache so the door scene starts clean.

Internals worth knowing:

- Internal room ids and door labels (`'THE GALLERY'`, …) come from the original project and still pick the door textures: **don't rename them**. Displayed names are in `src/data/rooms.js`.
- Behind each door only the short vestibule (`RoomInterior.jsx`) remains. The old 3D room interiors and the in-site défi panels are in `src/_unused/` (not imported, not bundled, not linted).
- The 3D fonts support French accents but have no `→` or `✓` glyph: use `–` in 3D text.

## Data

| File | Content |
|---|---|
| `src/data/inventions.json` | inventions used by the SEO plugin and the screen-reader overlay; `INV-2039` is a locked stub |
| `src/data/timeline.json` | eras + milestones |
| `src/data/rooms.js` | displayed room names, door sign lines, museum name |
| `src/data/museumData.js` | adapter over the JSON (no texture preloading anymore) |

The real `INV-2039` content is server-side only: `functions/_data/inv-2039.json`.

## Achievements

Stored in `localStorage` (`elites_achievements`). "Gardien de la Mémoire" (Cyber Escape) is **never saved**: it unlocks on victory for the current visit only, like the rest of the escape (no persistence, see docs/escape/README.md).

## Backend (Cloudflare Pages Functions)

| Route | File | Status |
|---|---|---|
| `GET /api/health` | `functions/api/health.js` | `{ ok: true }` |
| `GET /api/state`, `POST /api/answer`, `POST /api/reset`, `GET /api/hint/:door`, `GET /api/auth-log` | `functions/api/*.js` | Cyber Escape (their Flask routes, same JSON; docs/escape) |
| `GET /cyber-escape/`, `/admin-fake`, `/sauvegarde-2026.txt` | `functions/cyber-escape/index.js`, `functions/admin-fake.js`, `functions/sauvegarde-2026.txt.js` | Cyber Escape page (fresh run each load) + door 2 clues |
| `GET /api/docagent/status` | `functions/api/docagent/status.js` | `{ ai, provider, model }` |
| `POST /api/docagent` (+ `/run` alias) | `functions/api/docagent/index.js` | DocAgent NDJSON stream (docs/docagent) |
| `GET/POST /api/votes` | `functions/api/votes.js` | 501 stub |
| `POST /api/log` | `functions/api/log.js` | 501 stub |
| `/api/watch/api/*` | `functions/api/watch/**` | Museum Watch on D1: ingest, public summary, stats, admin search / detail / live SSE (docs/MUSEUM_WATCH.md) |

Helpers in `functions/_lib/`: `http.js`, `logger.js` (shared JSON logger), `cyber.js` (Cyber Escape), `llm.js` (the only AI provider module, Groq), `privacy.js`, `docagent.js`, `watch.js` (Museum Watch: sanitize, likely cause, D1). `functions/api/_middleware.js` reports API 5xx / exceptions to D1 (`WATCH_DB`). `npm run dev` does **not** run the functions: use `npm run dev:full` (Vite + wrangler on 8788, `/api` proxied). `functions/sanity-cdn/` is a leftover of the original project.

## Secrets and config

- `.env` (gitignored) holds `VITE_*` values, which end up in the browser: never put a secret there.
- Server secrets go in `.dev.vars` locally (gitignored) and in Cloudflare Pages env vars in production: `ESCAPE_SECRET`, `GROQ_API_KEY` (+ optional `GROQ_MODEL`), `WATCH_ADMIN_KEY` (Secret). D1 binding `WATCH_DB` (`wrangler.toml`).
- `.env.example` lists every variable with empty values.

## Other notes

- Preloading: `src/config/texturePreloadList.js` (entrance, corridor, UI only).
- Screen-reader overlay: `src/components/ui/ScreenReaderOverlay.jsx`.
- SEO: `seo-plugin.js` (JSON-LD, hidden HTML list, `/llms.txt`).
- `public/_headers`: generic security headers, no CSP yet.
- Lint: `npx eslint src` reports ~150 errors inherited from the original code; don't add new ones.

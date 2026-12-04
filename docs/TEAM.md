# Team guide — THE ELITES MUSEUM (La Nuit de l'Info 2026)

The museum is the **hub**: a 3D entrance + corridor with one door per défi.
Each défi is **its own separate project** (own repo / deploy). The museum only links to it.

## Plug in a défi (the only step)

Open `src/config/defiLinks.js` and paste your défi's URL:

```js
escape: { room: "SALLE CYBER", url: "https://escape.example.org" }, // contact door
```

- URL set → clicking the door opens it, then the visitor goes to that URL (same tab).
- URL empty → the door opens, a neon "🚧 Salle en préparation, revenez bientôt" appears, the door closes.
- The ★ menu (top right) and the map use the same file.

| Défi | Door (room id) | Key in `defiLinks.js` |
|---|---|---|
| Description produit Caméléon | Salle des Inventions (`gallery`) | `chameleon` |
| DocAgent | Atelier du Conservateur (`studio`) | `docagent` |
| Data Detective | no door: their kiosk in the corridor (+ ★ menu, map) | `detective` |
| Cyber Escape | Salle Cyber (`contact`) | `escape` |
| Museum Watch (Logs) | MUSEUM WATCH (`about`) | `logs` |

## Run the museum

```bash
npm install
cp .env.example .env      # optional
npm run dev               # http://localhost:5173
```

## Shared files: tell the team before editing

| File | Why |
|---|---|
| `src/config/defiLinks.js` | every door and menu entry; only touch **your** line |
| `src/components/canvas/**` | the 3D entrance and corridor: test after any change |
| `src/data/inventions.json` | schema shared with the SEO plugin and screen-reader overlay |
| `functions/**` | the museum's own backend stubs |

## Rules

- **No secrets** in `src/` or in `VITE_*` variables (they are public in the bundle).
- Visible text in French. Keep text contrast AA and respect `prefers-reduced-motion`.
- Lint: `npx eslint src` currently reports ~150 errors inherited from the original code. Don't add new ones.
- Retired code (old 3D rooms, old in-site panels) lives in `src/_unused/`: not built, not linted.

## Notes per défi

### Cyber Escape
- **Built into the museum** (not an external link): locked SALLE CYBER door → keypad → 3D Cyber
  room with 3 puzzles → victory. Full guide: [docs/escape/README.md](escape/README.md),
  solutions for the jury: [docs/escape/SOLUTIONS.md](escape/SOLUTIONS.md).
- The SALLE CYBER door ignores `DEFI_LINKS.escape.url`; the ★ menu entry still uses it.
- Answers are checked only by `functions/api/escape/submit.js` (hashes, signed run token kept in memory: no persistence, a refresh restarts from zero; rate limit per IP).
  Needs `ESCAPE_SECRET` (`.dev.vars` locally, Cloudflare env var in production).
- Test the full run with `npm run dev:full` (Vite + Functions; plain `npm run dev` has no `/api`).
- Never put an answer in `src/` or `public/`. Regenerate puzzle files with
  `node scripts/escape/generate-puzzles.mjs`.
- INV-2039's real content stays in `functions/_data/inv-2039.json`; it is returned only after
  the 3 puzzles and then shown on a corridor frame.

### DocAgent
- The team's app ships **unchanged** in `apps/docagent/`; its root component is mounted in a
  full-screen overlay over the museum (`DefiOverlay.jsx`, lazy-loaded; `overlay: true` in
  `defiLinks.js`), opened by the ATELIER door, map and ★ menu. Her « Quitter la salle » → back in
  front of the door, no reload. Only 2 changes in her `App.jsx` (default API, `onExit` prop):
  see [docs/docagent/README.md](docagent/README.md).
- Server: `functions/api/docagent` follows her protocol (`apps/docagent/src/rooms/docagent/agents/schemas.js`)
  and imports her rules/validation from there. AI: Groq, `GROQ_API_KEY` server-side only;
  provider code in `functions/_lib/llm.js` only. No key → her rules (`source: "local"`).
- Our earlier museum-style 3D Atelier is in `src/_unused/atelier/` (not rendered).
- Test: `npm run dev:full`, then `node scripts/docagent/smoke.mjs`.

### Caméléon (Decathlon Chameleon Lab 2046)
- Their room, unchanged: `src/chameleon/` (their structure: `rooms/decathlon/**`, `core/`,
  `museum.css`, Space Grotesk font), copied from `decathlon-chameleon-lab` (import tree of
  `DecathlonRoom.jsx` only). Their guides and licences: `docs/chameleon/`.
- Opens from the SALLE DES INVENTIONS door (after its animation), the map and the ★ menu: full-screen
  overlay over the museum (`DefiOverlay.jsx` → `ChameleonRoom.jsx`, lazy-loaded), museum paused.
  Their Esc stays theirs (pointer / cards); exit = our « ⬅ Retour au couloir » (top-left): back in
  front of the door, no reload. Their `museum.css` is global, so it is injected only while open.
- No change in their files; no new dependency (same three / fiber / react).

### Data Detective
- Their code, unchanged: `src/components/DataDetective/` (Observatory 3D room, kiosk, HUD, store,
  rules + 12 Vitest tests: `npm test`). Jury guide: `DATA_DETECTIVE.md` (repo root).
- Entry: their kiosk hangs in the corridor (every segment, between Gallery and Studio doors);
  click → camera flight + scan → Observatory; « Quitter » / Échap → back where you stood.
  No door: the ★ menu and the map link « ◆ DATA DETECTIVE » start the same entry
  (`kiosk: true` in `defiLinks.js`, `src/lib/dataDetectiveBridge.js`: nearest kiosk).
- Their only change for the museum: `DataDetectiveSign.jsx` answers the `dd:offer` event (8 lines).
- Our glue: `DataDetectiveGlue.jsx` (their materials skip night mode; no kiosk click while our
  camera moves), `DataDetectiveRenderMode.jsx` (in the Observatory: their original renderer look,
  no bloom of ours).

### Logs
- Their code, unchanged: `src/museumWatch/` (collector, 3D WatchRoom, boundary). Details: `docs/MUSEUM_WATCH.md` (« Version intégrée »).
- The MUSEUM WATCH door (`about`), the map and the ★ menu open their room in the overlay; « Return to hallway » goes back to the door.
- Backend: `functions/api/watch/**` + `functions/_lib/watch.js` on Cloudflare **D1** (`WATCH_DB`, `migrations/`).
  Run `npm run db:migrate:local` once. Admin: `/admin/logs` with `WATCH_ADMIN_KEY` (server-side only).

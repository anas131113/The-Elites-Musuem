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
- The ★ menu (top right) and the map use the same file. `/admin/logs` redirects to `logs.url`.

| Défi | Door (room id) | Key in `defiLinks.js` |
|---|---|---|
| Description produit Caméléon | Salle des Inventions (`gallery`) | `chameleon` |
| DocAgent | Atelier du Conservateur (`studio`) | `docagent` |
| Data Detective | La Frise du Temps (`about`) | `detective` |
| Cyber Escape | Salle Cyber (`contact`) | `escape` |
| Logs | no door: ★ menu + `/admin/logs` | `logs` |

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
- The team's app ships **unchanged** in `apps/docagent/` (own Vite app), built into
  `public/defis/docagent/` and served at `/defis/docagent/`; the ATELIER door, map and ★ menu link
  there (`defiLinks.js`). Only 3 changes in her files (base path/output, default API, back link + Esc):
  see [docs/docagent/README.md](docagent/README.md).
- After changing her app: `npm run build:docagent` and commit `public/defis/docagent/`.
- Server: `functions/api/docagent` follows her protocol (`apps/docagent/src/rooms/docagent/agents/schemas.js`)
  and imports her rules/validation from there. AI: Groq, `GROQ_API_KEY` server-side only;
  provider code in `functions/_lib/llm.js` only. No key → her rules (`source: "local"`).
- Our earlier museum-style 3D Atelier is in `src/_unused/atelier/` (not rendered).
- Test: `npm run dev:full`, then `node scripts/docagent/smoke.mjs`.

### Logs
- `/admin/logs` on the museum redirects to `DEFI_LINKS.logs.url` (or shows "en préparation").
- `src/lib/logger.js` / `functions/api/log.js` are still stubs if you want the museum to report its own errors.

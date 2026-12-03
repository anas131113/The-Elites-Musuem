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
- `INV-2039` is a locked stub in `src/data/inventions.json` (`title: "???"`, `locked: true`). Its real content is in `functions/_data/inv-2039.json`, server side only. The escape's backend must check the answers and **return that content only once the mission is solved**. Never copy its title or text into `src/` or `public/`.
- **Achievement handoff:** when the mission is solved, set `localStorage.setItem('elites_escape_solved', 'true')`. On its next load the museum unlocks "Gardien de la Mémoire" (`src/context/AchievementsContext.jsx`).
  ⚠️ localStorage is **per domain**: this only works if the escape runs on the museum's domain (e.g. `museum.example/escape/`). If it is on another domain, it won't fire; we'll handle it later (e.g. a `?escape=solved` return link checked by the museum, or a signed token).

### Logs
- `/admin/logs` on the museum redirects to `DEFI_LINKS.logs.url` (or shows "en préparation").
- `src/lib/logger.js` / `functions/api/log.js` are still stubs if you want the museum to report its own errors.

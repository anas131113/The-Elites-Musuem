# 🏛️ THE ELITES MUSEUM

**Musée des réussites de l'Humanité · 2006 → 2046**, a hand-drawn interactive 3D museum built for **La Nuit de l'Info 2026**.

Visitors walk through a sketched corridor; each door leads to one of the night's défis (separate projects, linked from `src/config/defiLinks.js`):

| Room | Défi |
|---|---|
| 🖼️ Salle des Inventions (`/gallery`) | Description produit Caméléon + Boutique du futur |
| 🛠️ Atelier du Conservateur (`/studio`) | DocAgent (multi-agent AI) |
| 📜 La Frise du Temps (`/about`) | Data Detective: Hall of Fame |
| 🔐 Salle Cyber (`/contact`) | Cyber Escape: "Opération Mémoire Effacée" |
| 🧾 `/admin/logs` | Un café, deux sucres, trois erreurs dans les logs |

> Based on [ITom's 3D portfolio](https://github.com/ITomPoland/portfolio-itom) (MIT). See [Credits](#credits--license).

## Stack

React 19 · Vite 7 · Three.js / React Three Fiber / drei · GSAP · SCSS · Cloudflare Pages + Pages Functions.

## Run it locally

Node.js 20+.

```bash
npm install
cp .env.example .env      # optional, every value can stay empty
npm run dev               # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | dev server (front end only; `/api/*` is not served) |
| `npm run build` / `npm run preview` | production build / preview it |
| `npm run dev:full` | dev server **and** `functions/api/*` (wrangler on 8788, `/api` proxied); needs `.dev.vars` |
| `npx eslint src` | lint (≈150 errors already come from the original code: don't add new ones) |

Turn on hardware acceleration in your browser for a smooth 3D experience.

## Project layout

```
src/
  components/canvas/   3D scene: entrance, corridor, doors (original engine)
  components/ui/       navigation, ★ menu, map, notices, screen-reader version
  config/defiLinks.js  URL of each défi  ← paste links here
  _unused/             retired 3D rooms and panels (not built)
  context/             Scene / Défi / Achievements / Audio / Performance state
  data/                inventions.json, timeline.json, rooms.js, museumData.js
  lib/                 api.js (fetch /api/*), logger.js (logError)
functions/api/         Cloudflare Pages Functions (backend stubs)
docs/                  ARCHITECTURE, TEAM, CREDITS
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit, data, backend, secrets.
- [docs/TEAM.md](docs/TEAM.md): branches, folders each team owns, shared files, house rules.
- [docs/CREDITS.md](docs/CREDITS.md): origin of every asset and what still needs replacing.

## Accessibility

Every door and défi is also reachable from the ★ menu and the map (plain links). The 3D content also exists as plain HTML in a screen-reader overlay.

## Credits & license

The 3D engine and the code it is based on come from **ITom's portfolio** by Tomasz "ITom" Szmajda, under the [MIT License](LICENSE).
The original project states that its personal assets, textures, images and copywriting are © Tomasz Szmajda and may not be reused without permission. Some of them are still in this repository: [docs/CREDITS.md](docs/CREDITS.md) lists them and what replaces them.

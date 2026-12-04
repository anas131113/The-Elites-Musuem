# The Elites Museum 2046

This worktree is based on `8c3dd10`. The shared museum redesign uses the existing corridor generator, scroll and camera controller, door pivots, and challenge routes.

## Run locally

Use Node.js 24 and the museum's existing npm lockfile. Install with `npm ci` in a regular checkout, then run `npm run dev -- --host 127.0.0.1 --port 5176`. The local verification worktree shares the existing dependency installation through a junction and uses its own Vite optimizer cache. For live Museum Watch data, set `VITE_MUSEUM_WATCH_URL` before starting Vite.

## Shared scene changes

- `src/components/canvas/future/Architecture.jsx` builds the corridor deck, instanced panel runs and ribs, wayfinding, and proximity-lit gateway frames.
- `src/components/canvas/future/Exhibits.jsx` contains the Humanity Timeline, dimensional wall showcases, and original procedural satellite, processor, drone, scanner, and orbital habitat meshes. The 2036 and 2046 labels identify speculative concepts. Click a timeline marker or a showcase to reveal its text.
- `src/components/canvas/future/materials.js` defines the shared palette and local signage font.
- `CorridorWalls.jsx` retains the door gaps and segment boundaries while replacing the straight-wall, flooring, and ceiling meshes. `CorridorSegment.jsx` replaces decorative pictures and doodles with showcases.
- `EntranceDoors.jsx`, `EmptyCorridor.jsx`, and `DoorSection.jsx` change the vestibule and public-facing entrance surfaces while using the existing interaction and transition handlers.
- `Experience.jsx`, `RoomWarmup.jsx`, `App.jsx`, `Preloader.jsx`, `MuseumEntryLoading.css`, and `texturePreloadList.js` connect the new shared scene, streamline startup, and remove unneeded preload requests.
- `vite.config.js` gives the redesign a separate dependency cache. This addresses a local stale-module HTTP 504 encountered when loading the Decathlon scene from a shared dependency installation.

The tree and flat traditional hallway pictures are removed from the active shared scene. Existing asset files are preserved for reuse by other branches and rooms. The added Orbitron TTF is from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/orbitron) under the already bundled SIL Open Font License. The existing museum navigation was retained. The redesign adds original geometry and uses no game assets.

## Protected scope

No source or assets were changed in `src/chameleon/`, `src/escape/`, `src/components/DataDetective/`, `src/museumWatch/`, `apps/`, `functions/`, `public/escape/`, or `public/archives-2046/`. The painted door backs, existing pivot transitions, Cyber keypad logic, and independent challenge renderers remain part of the original integration. New architectural geometry is placed at the wall edges or overhead, outside the corridor camera path.

## Screenshots

- [Entrance before](../verification/entrance-before.png)
- [Entrance after](../verification/entrance-after.png)
- [Main corridor](../verification/hall-after.png)
- [Door and wall showcases](../verification/showcases-after.png)
- [Cyber door keypad](../verification/cyber-door.png)

## Browser and performance verification

The entrance and corridor screenshots use the 1280 × 800 Chromium software WebGL viewport. A 30-frame sample in the corridor during the browser check measured a median of 83.3 ms and a 90th percentile of 83.4 ms per frame, roughly 12 fps in software rendering. No hardware-accelerated benchmark was run.

| Exhibition | Entry and exit verified |
|---|---|
| Salle des Inventions | Both the physical gallery door and the Défis route opened the original Decathlon 3D Canvas and returned to the corridor. |
| Atelier du Conservateur | Existing Défis route opened DocAgent. Escape returned to the corridor. |
| La Frise du Temps | Existing Défis route entered the Data Detective kiosk and the kiosk exit returned to the corridor. |
| Museum Watch 2046 | Existing Défis route opened the 3D room and its return button closed it. The separate local API must allow the preview origin for live data. |
| Salle Cyber | The physical door opened the original keypad in Chromium. Entry beyond the keypad and the complete puzzle walkthrough still need verification. |

## Build and checks

- Vite production build passed with the existing size warning for the main chunk.
- Vitest passed all 15 tests.
- Targeted ESLint passed on the new shared scene modules and the new startup component. Full repository lint still reports existing findings.

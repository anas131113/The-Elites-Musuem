# Chameleon Lab validation

## Production build and unit checks

`pnpm build`, `pnpm lint`, `pnpm typecheck` and `pnpm test` completed successfully. Six Node tests cover product categories, verified sizing, contextual recommendations, guided collision paths, proximity thresholds, line of sight and dismissal. The two official JSON files retained their prior SHA-256 hashes.

The production build reports a lazy scene chunk of approximately 913 kB minified and 251 kB gzipped. The accessible route does not load the 3D scene. Standard rendering uses a generated studio reflection map. Low quality skips that map and caps the rendering pixel ratio at 1.

## Chrome interaction checks

The browser suite passed on the Vite production preview at 1440 × 900 and on a 390 × 844 emulated mobile viewport. It verifies real pointer-lock acquisition and release, mouse-motion event handling without a held button, Z/W and arrow movement, the two product previews, E interaction, preservation of the projected world anchor, Continue exploring, departure and dismissal behavior, and UI settings persistence.

The same run checks Beginner, Intermediate and Expert copy, drivetrain and heel inspection, size matches, assembly separation, terrain, Second Life, timeline, text-to-speech controls via an API stub, mobile 3D controls appearing, and entry into the mobile 2D alternative when WebGL is deliberately unavailable.

A targeted run on the final build confirmed that dismissal briefly applies the fade-out state, then detaches the tablet. A short 1200 × 750 standard-quality idle sample in Chrome SwiftShader recorded two instrumented WebGL frames with 1.67 s between them. This software-rendering sample is too short to characterize real GPU throughput and shows that this environment was slow.

Nineteen requested views are captured in `test-results/upgrade/`, including the two automatic tablets and the three experience levels. Chrome used SwiftShader. Physical GPU throughput, full screen-reader compatibility, actual narration audio and live workshop inventory are outside the verified results.

## Workshop update

Run `node test/workshop.mjs` with the local preview serving. The focused Chrome suite exercises all four bays, pointer-lock E interaction with stable camera anchor, narration dispatch, live bicycle-to-textile guidance, restoration controls, the archive and the 2D alternative. This run used a 1280 × 800 viewport with SwiftShader and Low graphics. It saves four unobstructed station captures and three interaction or archive views in `test-results/workshop/`.

The workshop unit tests cover collision-free bay access, per-bay target selection and textile-specific instructions at each station. The procedural maintenance demonstration represents three steps through equipment highlighting. The restoration comparison is illustrative.

## Smart Terrain Experience update

The focused Chrome script `node test/terrain.mjs` uses a 1280 × 800 viewport and SwiftShader. It covers terrain switching, the elevated overview, side and top-down views, cyclist follow, full and cleared scenery, Expert content, proximity, E interaction, restored first-person anchor, playback rate, pause and restart. The scene was captured in `test-results/terrain/`. The ten unit tests include closed routes, surface following and the table's proximity anchor. The production build, lint and type check succeeded.

The route and miniature rider are illustrative. Measurements of bicycle performance and GPU throughput on physical devices were outside this run. The production build still flags the lazy 3D chunk, at about 952 kB minified.

## Final audit

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Passed, including 10 unit tests. Vite flags the lazy 3D bundle at 953.50 kB minified and 262.35 kB gzip. |
| `pnpm test:browser` on the preview at port 4173 | Passed with Chrome SwiftShader, including pointer lock, proximity, 2D and emulated mobile. |
| `node test/workshop.mjs` and `node test/terrain.mjs` | Passed on the preview. |
| `node test/integration.mjs` against Vite at port 5176 | Passed shared Canvas mounting, pointer lock, release and host camera handoff. |
| `node test/render-audit.mjs` | Compared the earlier build and the final preview with instrumented WebGL calls. See [the comparison](FINAL_AUDIT.md#7-performance). |

Use `NEXUS_TEST_URL=http://127.0.0.1:4173/` for the full browser run against the production preview. For a previous-build comparison, serve that build separately and pass its origin through `NEXUS_BASELINE_URL`. Set `NEXUS_BROWSER_CHANNEL=chrome` to use installed Chrome.

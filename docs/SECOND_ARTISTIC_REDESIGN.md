# The Elites Museum 2046 — second artistic pass

Preview from this checkout with `npm run dev -- --host 127.0.0.1 --port 5176`. The work is based on the published `new-interface` redesign at `7608204`.

## What changed

The first gallery used near-white wall runs, small rectangular frames, repeated ceiling beams and vents, and a dark center lane. This pass replaces them with four color atmospheres across the existing repeating plan. Sculpted relief panels, curved framing, overhead ribbons and orbital pendants lead to alternating open stages, circular orbital displays, and a vertical botanical-inspired DNA display. Copper and gold details balance the indigo, orchid and emerald finishes. Bronze-colored floor inlays and medallions guide the eye while keeping the floor height and circulation path.

The first gallery features an animated robotic arm. The other displays include the orbital study, DNA double helix, communications satellite, and speculative orbital habitat. The physical 3D pedestals, geometry and lighting are part of the scene. Click a gallery exhibit for the additional label.

The Humanity Timeline now has a broader base, larger artifacts, four stacked rotating rings over a taller spine, and separate amber, blue, mint, orchid and coral era markers. The speculative 2036 and 2046 concepts retain their labels. The model orbits, floating artifacts, and robotic arm respect reduced motion.

Each protected room retains its existing identifier, location, opening logic and interior. The public-facing gateway shells use accents matched to the actual room registry. All new artifacts and architectural geometry are original procedural assets. This pass adds no external game assets or texture downloads.

## Files

- `src/components/canvas/future/materials.js` defines the gallery and room accents.
- `src/components/canvas/future/Architecture.jsx` contains the curved architecture, floor inlays, shared geometry and materials, and themed gateways.
- `src/components/canvas/future/Exhibits.jsx` contains the new models, display compositions, ceiling pendants, and expanded timeline.
- `src/components/canvas/corridor/CorridorWalls.jsx` applies the new surfaces within the existing door gaps.
- `src/components/canvas/corridor/DoorSection.jsx` sets the exterior gateway accents.
- `src/components/canvas/entrance/EntranceDoors.jsx` applies the new foyer colors and positions the expanded timeline.

The surrounding camera, routes, exhibition programs, and backends are outside the redesign and have no source changes.

## Visual checks

- [Entrance before](../verification/second-pass/entrance-before.png) and [after](../verification/second-pass/entrance-after.png)
- [Hall before](../verification/second-pass/hall-before.png) and [after](../verification/second-pass/hall-after.png)
- [Gateway and large exhibits](../verification/second-pass/showcases-after.png)
- [Orbital gallery](../verification/second-pass/orbital-gallery.png)
- [Living gallery](../verification/second-pass/living-gallery.png)

## Verification

- Production Vite build passed. It reports a large main chunk.
- All 15 Vitest tests passed. Targeted ESLint passed on the shared scene additions. Full-repository lint reported 133 errors and 16 warnings before the final batching change.
- Chromium verified opening and exiting the Decathlon 3D scene, DocAgent, Museum Watch, and Data Detective through their existing Défis controls. Clicking the physical Salle Cyber door opened the original keypad. The Cyber puzzle and the other physical door animations were not exercised in this pass.
- The 5176 preview origin is not on the standalone Watch service's local CORS allowlist. Chromium reached the Watch room and its exit, but that preview did not show live telemetry.
- A 25-frame Chromium software WebGL corridor sample measured 133.3 ms median and 133.4 ms p90 at 1280 × 800, about 7.5 fps. Hardware-accelerated frame rates were not measured.
- The Git diff for protected room source, room assets, APIs, and backend folders was empty.
- [Physical Cyber keypad](../verification/second-pass/cyber-gateway.png)

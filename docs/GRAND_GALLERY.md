# The Elites Museum 2046 — Grand Gallery of Human Progress

Run the museum from this checkout with `npm run dev -- --host 127.0.0.1 --port 5176`. The changes are local to this checkout.

## Reference and architectural decisions

The supplied image shows a symmetrical procession of columns, dark wainscoting, warm sconces, long-perspective arches, carved upper trim, and small patterned stone tiles. The redesign uses those spatial relationships. The reference image is not part of the app's assets.

- The shared barrel vault rises above the old flat ceiling. The existing floor height, corridor centerline, and doorway gaps are preserved. Fluted columns, capitals, cornices, decorative upper balustrades, and gold-lined ribs frame the perspective.
- Individual stone-colored triangles form a geometric floor inlay with brass edge strips. Warm wall panels sit above walnut-colored wainscoting. Sconces and suspended chandeliers are all modeled in 3D.
- The entrance and public sides of the exhibition portals use fluted columns, curved gold borders, and access panels. The repeating passage doors have the same frame language.
- The existing animated 3D arm, satellites, DNA sculpture, and orbital models use warm gold showcase frames. The Humanity Timeline retains its floating artifacts and year labels over a revised stone and bronze base.
- Shared column and baluster geometry is instanced. Vaults and floor patterns use single vertex-colored meshes per segment. Exhibition motion continues to respect the existing reduced-motion setting.

## Files and protected scope

`src/components/canvas/future/GrandGallery.jsx` adds the shared architecture and materials. `Architecture.jsx` retains the reusable mesh and label helpers, and `Exhibits.jsx` updates the shared showcase finishes and timeline. `CorridorSegment.jsx`, `CorridorWalls.jsx`, `DoorSection.jsx`, `SegmentDoors.jsx`, `EmptyCorridor.jsx`, and `EntranceDoors.jsx` mount the architecture within the existing scene and door handlers. No external assets were added.

The protected room source, assets, navigation logic, and backend/API folders have no redesign diff. Their routes, camera and door interactions were reused.

## Visual evidence

- [Entrance before](../verification/grand-gallery/entrance-before.png) and [after](../verification/grand-gallery/entrance-after.png)
- [Hall before](../verification/grand-gallery/hall-before.png) and [after](../verification/grand-gallery/hall-after.png)
- [Showcase and portal](../verification/grand-gallery/showcases-after.png)
- [Orbital gallery](../verification/grand-gallery/orbital-gallery.png)
- [Living gallery](../verification/grand-gallery/living-gallery.png)

## Test results and limitations

| Entrance | Browser verification |
|---|---|
| Salle des Inventions | Physical gateway opened the original Decathlon 3D view and returned to the corridor. |
| Atelier du Conservateur | Physical gateway opened DocAgent, and Escape returned to the corridor. |
| La Frise du Temps | The physical gateway opened the existing Data Detective kiosk, and its exit returned to the gallery. |
| Salle Cyber | The physical gateway opened the original keypad. Entry beyond the keypad and the full puzzle walkthrough were not exercised. |
| Museum Watch | The existing Défis route opened and exited the 3D room. The local monitoring backend's CORS allowlist does not include port 5176, so live alerts were not verified on this preview origin. |

- The Vite production build passed with a large-bundle warning, and Vitest passed all 15 tests.
- Targeted ESLint passed on the shared architecture. Full-repository lint reports existing findings.
- Chromium software WebGL at 1280 × 800 measured 100 ms median and 116.7 ms p90 over a 25-frame gallery sample. Hardware-accelerated performance was not measured.
- The Git diff for protected room directories, room assets, and backend/API folders is empty. No deployment or commit was made.

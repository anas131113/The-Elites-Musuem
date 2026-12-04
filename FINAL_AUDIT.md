# Final audit · Decathlon Chameleon Lab 2046

## 1. Problems found

The 3D room repeated unchanged proximity calculations, submitted excess geometry for miniature exhibits and used full resolution on the software renderer. Some inspection controls scrolled out of view or left keyboard focus on a dismissed panel. The workshop map activated its panel outside the intended exit zone.

## 2. Completed interactions

The Chameleon Core and Sports Evolution wall now reveal their own proximity previews. The interaction key can open the nearby exhibit panel. Floor directions mark the Circular Sports Lab and Terrain Simulator.

## 3. Improved features

First-person controls, the two product tablets, contextual profile, workshop and four terrains remain available through the existing routes. The graphics preference now offers Automatic, Standard and Low. Inspection headers keep the return control visible while reading.

## 4. Removed code

Removed the unused pre-redesign terrain view and fallback wrapper. The spatial terrain and complete accessible exhibit are the active entry points.

## 5. Bugs corrected

Fixed the workshop exit threshold and restored useful keyboard focus after guided navigation or tablet dismissal. Keyboard activation of Continue exploring returns focus to the scene. A pointer click can explicitly resume mouse capture. Embedded settings restore the host document’s prior styles when the room deactivates.

## 6. Visual review

Chrome desktop screenshots were inspected for the entrance, gravel detail, terrain overview and Second Life workshop. The two hero models retain their full exhibit geometry. Smaller workshop, archive and diagram models use fewer subdivisions.

## 7. Performance

Five-frame samples in Chrome SwiftShader at a 1280 × 800 viewport. Frame interval measures the observed browser cadence for this test machine. Draws and triangles are WebGL submissions, including repeated passes.

| Entrance | Buffer | Draws per frame | Triangles per frame | Mean frame interval |
|---|---:|---:|---:|---:|
| Before, Standard | 1280 × 800 | 713 | 297,468 | 1,979 ms |
| After, Standard | 1280 × 800 | 704 | 252,974 | 1,846 ms |
| After, Automatic | 1049 × 656 | 704 | 249,050 | 521 ms |

Standard submits roughly 15% fewer triangles at equal resolution. Automatic reduces software render resolution and reflection cost. Low reduces the ambient update rate. Hidden-document updates are suspended. This sample remained slow under software rendering and cannot predict hardware FPS.

## 8. Official levels and national museum

| Level | Room implementation |
|---|---|
| 1 · Variable product interface | Distinct RS 100 and GRVL AF information, context-sensitive tablets and component highlights |
| 2 · UX and sports ecosystem | Fit guides, contextual accessories, four interactive terrains, repair, refurbishment and material recovery |
| 3 · Augmented accessibility | Guided stops, complete 2D exhibit, keyboard access, high contrast, text size, simplified reading, reduced motion and speech controls |
| 4 · Contextual personalization | Local rules reorder and adapt information by experience, priority, sport and terrain |

The Sports Evolution wall uses the national museum’s 2006–2046 horizon. Documented sporting history and fictional future objects carry distinct labels. See the [national subject](https://www.nuitdelinfo.com/materiel_communication/2026/sujets/LaNuitDeLInfo2026-Sujet-1-Musee-2026.pdf) and [Decathlon requirements](DECATHLON_REQUIREMENTS.md).

## 9. Verification

See [test report](TEST_REPORT.md) for commands and results. The two original product JSON files retained their hashes. The render audit found no page exceptions or failed loading requests in its sampled entrance views.

## 10. Jury assessment and limitations

The clearest demonstration of creativity and contextual intelligence is changing the visitor profile at the same product and watching the information order and physical exhibit respond. The workshop and timeline connect a familiar product to the museum’s broader storyline. The main presentation risk is a slow software-only machine. Guided and 2D paths permit a visit on a machine that cannot run the room comfortably. Physical phones, hardware GPU frame rates, long-session memory and assistive technology require separate checks.

The sponsor data supplies aggregate ratings and omits live workshop stock, inseam and XXL thresholds. The models and terrain are representative. The terrain route does not measure bicycle performance.

## 11. Files

- Room UI and preferences · `DecathlonRoom.jsx`, `ExhibitAccess.jsx`, `ExhibitDetails.jsx`, `preferences.js` and `room.css`.
- Spatial interactions and layout · `spatial/DecathlonScene.jsx`, `SpatialReadout.jsx`, `RoomNavigation.jsx`, `RoomEnvironment.jsx` and `proximity.js`.
- Geometry · `models.jsx`, `spatial/KnitModel.jsx`, `ArchiveArtifacts.jsx` and `CircularWorkshop.jsx`.
- Tests · `test/browser.mjs`, `render-audit.mjs`, `integration.mjs`, `host-audit.html` and `host-audit.jsx`.
- Delivery · `README.md`, `ARCHITECTURE.md`, `ROOM_INTEGRATION.md`, `DECATHLON_REQUIREMENTS.md`, `DEMO_SCRIPT.md`, `TEST_REPORT.md` and this report. License sources are listed in [Attributions](ATTRIBUTIONS.md).

## 12. Handoff

Run `pnpm install` and `pnpm dev` with Node.js 22.12 or newer and pnpm 11. For the museum shell, follow the [shared Canvas and input ownership setup](ROOM_INTEGRATION.md). Use the [jury walkthrough](DEMO_SCRIPT.md) for the presentation.

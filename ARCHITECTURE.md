# Room architecture

The DOM entry point opens the Decathlon room directly. The room owns a lazy fullscreen R3F Canvas and displays a semantic DOM overlay on demand.

Automatic graphics lowers render scale and reflection cost when it detects a software WebGL renderer. Low graphics caps ambient updates at about 15 Hz. The spatial readout recomputes proximity when camera position, heading or tablet eligibility changes. Miniature exhibits use reduced geometry detail.

- **Navigation and input.** `spatial/RoomNavigation.jsx` handles pointer lock, angle limits, sensitivity, key tracking, normalized horizontal velocity, touch and center-ray interactions. The room UI distinguishes paused, exploration, tablet and accessible modes. Opening a nearby tablet leaves input ownership with navigation. Explicit interaction releases pointer lock and freezes the camera. Continuing requests mouse ownership from the click handler.
- **Collision and guiding.** `spatial/layout.js` contains the architectural collision footprints and guided poses. Guided paths use segment checks and grid search. Manual walking resolves short axis-separated steps against the same footprints. It never applies camera pitch to movement.
- **Proximity.** `spatial/proximity.js` chooses a single eligible product with a 2.5 m entry, 3.05 m exit and 1.6 m interaction threshold. It checks the approach segment and viewing direction and remembers manually dismissed products until departure. `SpatialReadout.jsx` projects a world anchor to CSS and notifies React only when a station or interaction eligibility changes.
- **Presentation.** `SpatialProductTablet.jsx` supplies a short view with product-specific facts. `DecathlonRoom.jsx` composes detailed tabs, experience selection, inspection and the HTML alternative.
- **Rendering.** `GalleryMaterials.jsx` owns procedural terrazzo, curved coves, rounded furniture, coated glass and a prefiltered studio environment. `models.jsx` uses instanced spokes and tread geometry. `KnitModel.jsx` provides procedural knit bump and region highlighting. Low quality skips studio reflections and caps DPR at 1.
- **Products and accessibility.** The original supplier fixtures and `engine.js` supply facts, sizing and local recommendations for every view. `ExhibitAccess.jsx` and `preferences.js` provide persisted settings, speech pause/stop and the equivalent 2D directory.
- **Integration.** The scene can be mounted in the host museum, with the contract in [ROOM_INTEGRATION.md](ROOM_INTEGRATION.md).

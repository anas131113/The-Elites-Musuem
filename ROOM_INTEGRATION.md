# Decathlon room integration

`src/rooms/decathlon/spatial/DecathlonScene.jsx` exports **DecathlonScene**, an R3F subtree for the museum's existing perspective Canvas. The room takes ownership of the active camera until it is deactivated. Mount at the room origin and suspend your corridor camera controller during that period. The host restores its camera pose on exit.

| Scene prop | Contract |
|---|---|
| `active` | Enables the scene and input listeners. The room releases its pointer lock on unmount. |
| `initialCameraPosition` | Stable room-local `[x,y,z]`, default `[0,1.7,8.7]`. Use a point in walkable space. |
| `initialOrientation` | Optional stable `[pitch,yaw]` in radians, with zero roll. |
| `preferences` | Supports `motion`, `sensitivity` and `quality` (`auto`, `standard` or `low`). The standalone wrapper defaults to Automatic. |
| `productKind`, `point`, `profile`, `technical` | Current product (`cycle` or `textile`), component, experience level and information depth. |
| `terrain`, `lifecycle`, `archiveYear`, `exploded` | Installations and assembly state. |
| `onInteract(station,panel,selection)` | Registered exhibit action from the canvas. Selection may be a component, terrain or numeric index. |
| `onNearby(value)` | A transition to `{id,distance,interactive,panel}` or `null`. Distance is sampled when visibility or eligibility changes. |
| `controls` | Stable object initialized with `{dismissed:new Set()}`. Scene populates `request()`, `unlock()`, `interact()` and `nearby`. Set `space` to a DOM overlay element to receive projected `--anchor-x` and `--anchor-y`. Set `anchor` to a station id during an open product tablet. |
| `onLockChange`, `onContextLoss` | Callbacks for mouse ownership and WebGL fallback. |
| `blocked` | Freezes manual movement and mouse-look while a tablet uses the keyboard. |
| `command` | New object `{id}` requests a guided stop. The host supplies explicit commands for camera travel. |
| `direction` | Optional ref for touchscreen movement. Set `current` to `forward`, `back`, `left`, or `right` and call `direction.wake?.()`. |

**DecathlonRoom** is the standalone DOM wrapper with a single Canvas, HUD, semantic tablets and HTML fallback. It accepts `active`, `initialCameraPosition`, `initialCameraOrientation`, `onExit`, `preferences`, `onPreferenceChange(key,value)` and `onError`. Integrate the scene subtree when the museum already owns a Canvas. Call `controls.request()` synchronously in a user-initiated handler when restoring pointer lock.

Set the shared Canvas to demand rendering where appropriate. The scene schedules its ambient effects and camera changes, and restores the host's previous environment map on deactivation. All geometry and textures are local or procedural.

For a local shared-Canvas smoke test, start `pnpm dev --port 5176` and run `node test/integration.mjs`. Use `NEXUS_DEV_URL` for an alternate Vite development origin. The fixture exercises mounting in one Canvas, pointer lock and handoff to the host.

## Workshop scene signals

The Circular Sports Lab dispatches the existing `circular` panel action with a station ID and a numeric bay index. The proximity payload includes `workshopIndex` for the four workshop bays. Hosts can set the optional `workshopStep` to highlight a demonstration stage and use `productKind` to select mechanical or textile displays. The surrounding scene and existing product interactions use the same callbacks.

## Terrain inspection props

The host can set `terrainInspection` while the terrain tablet owns input, and pass `simulation` with `view`, `visibility`, `playing`, `speed`, `reset` and `restart`. The inspection controller uses the shared PerspectiveCamera and restores pose, field of view and projection offset when unmounted. The terrain proximity ID is `terrain`. A guided approach stop is available as `terrainApproach`.

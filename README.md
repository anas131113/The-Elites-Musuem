# Decathlon · Chameleon Lab 2046

A standalone, first-person Decathlon exhibition for Nuit de l’Info. The application starts inside the room. The existing `/#/rooms/decathlon` bookmark still opens it.

## Start locally

Use Node.js 22.12 or newer and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open [the room](http://127.0.0.1:5173/). Click the 3D view to capture the mouse. Use the mouse to look and WASD, ZQSD or arrow keys to walk. Hold Shift to move faster. Aim at an exhibit and press E or click to inspect it. Escape releases the cursor or closes inspection. **Continue exploring** resumes from the same position and orientation.

Approach either product to see its glass tablet. Beyond the activation zone it disappears. Use Guided visit or the complete 2D exhibit in Accessibility to select an exhibit without first-person controls. On touch screens, drag to look and use the directional buttons.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

With the site serving, run `pnpm test:browser`. Install Playwright Chromium with `pnpm exec playwright install chromium`, or set `NEXUS_BROWSER_CHANNEL=chrome`. Set `NEXUS_TEST_URL` to test a production preview. Screenshots are saved under `test-results/upgrade/`.

Automatic graphics lower rendering cost if a software renderer is detected. Standard and Low remain selectable under Accessibility. See the [final audit](FINAL_AUDIT.md) for measurements and jury delivery notes.

[Room integration](ROOM_INTEGRATION.md) · [Architecture](ARCHITECTURE.md) · [Requirements](DECATHLON_REQUIREMENTS.md) · [Attributions](ATTRIBUTIONS.md) · [Tests](TEST_REPORT.md) · [Jury demonstration](DEMO_SCRIPT.md)

## Smart Terrain Experience

Use **Guided visit → Terrain simulator** for immediate inspection, or **Approach terrain table** to see the proximity tablet before entering. Escape or **Continue exploring** restores the original first-person pose. The advanced section provides camera presets, drag and zoom, playback, and landscape visibility. The rider is stationary with reduced motion enabled.

Run `node test/terrain.mjs` against the local preview for the focused browser checks and screenshots under `test-results/terrain/`.

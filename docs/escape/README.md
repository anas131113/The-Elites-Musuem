# Cyber Escape · SALLE CYBER

The team's game (branch `cyber`, Flask + Three.js): three sequential challenges in a 3D network
with portals. Solving all 3 restores the network and shows the final flag. In the museum it sits
behind the **SALLE CYBER** door, after the museum's own lock.

## How to play

1. In the corridor, the second empty frame (clue frame) gives the code. Click the SALLE CYBER door: the padlock shakes and the 3D keypad appears. Type the code and press Enter.
2. The door opens and their game opens full screen over the museum. The museum's 3D is paused, with no reload and no URL change.
3. « Entrer dans le réseau », then « Afficher l'énigme » for each portal. « Indice » gives a hint; « Recommencer » restarts.
4. One exit: **« ⬅ Retour au couloir »** (top-left, under their top bar) or **Esc**. You come back in front of the door.

The ★ menu and the map lead to the door (keypad first); they never skip the code. Reloading the page locks the door again. Each opening of the game starts from zero.

## Where each challenge lives

| Portal | What the player uses | Served by |
|---|---|---|
| 1 · Cryptographie | Base64 text in the challenge panel | `functions/api/state.js` (payload) |
| 2 · Sécurité web | `/admin-fake` → view source (Ctrl+U) → comment → `/sauvegarde-2026.txt` (also in `robots.txt`) | `functions/admin-fake.js` (their `admin_fake.html`), `functions/sauvegarde-2026.txt.js`, `public/robots.txt` |
| 3 · Forensique | `/api/auth-log` (sshd log) | `functions/api/auth-log.js` (their `build_auth_log`, same text) |

## Code

- **Their page (unchanged):** `public/cyber-escape/index.html` and `static/three.min.js`. Only the 4 Jinja expressions were replaced with static values: the site name ×3 (« THE ELITES MUSEUM ») and the `three.min.js` URL.
- **Their backend ported** to Cloudflare Pages Functions at the same paths and with the same JSON:
  - `GET /api/state`, `POST /api/answer`, `POST /api/reset`, `GET /api/hint/:door`, `GET /api/auth-log`;
  - `GET /admin-fake`, `GET /sauvegarde-2026.txt`;
  - `GET /cyber-escape/` (their page plus a fresh run).
  - Shared code: `functions/_lib/cyber.js`.
- **Their Python files** are kept for reference in `apps/cyber-escape-flask/` (not served, not deployed).
- **Museum side:**
  - `src/components/ui/CyberEscapeFrame.jsx`: same-origin iframe, exit, Esc and achievement.
  - `DefiOverlay.jsx` (`escape`).
  - `DoorSection.jsx`: keypad → overlay.
  - `src/lib/cyberDoorBridge.js`: ★ menu / map → nearest SALLE CYBER door.
  - Kept: `src/escape/` (Keypad3D, CyberLock, escapeStore, lockEvents) and the clue frame.
- **Victory:** when their page shows the flag (`<code class="flag">`), « Gardien de la Mémoire » unlocks. It is read from outside the iframe, with no change to their code, and is not saved (this visit only).
- **Retired:** the first Cyber Escape (3D room, terminals, INV-2039 reward, `/api/escape/*`, public puzzle files). It is archived in `src/_unused/escape/` (code, functions, docs, generators); none of it is built or served.

## Security

- **Answers:** stored only as SHA-256 of their normalization (spaces removed, upper case, like their `norm()`), in `functions/_lib/cyber.js`. Answers never appear in `public/` or the JS bundle. The backup file legitimately contains OMBRE: that is the puzzle.
- **Order enforced by the server:**
  - portal N answer → 403 until N-1 is solved;
  - `/admin-fake` and `/sauvegarde-2026.txt` → 403 before portal 1;
  - `/api/auth-log` → 403 before portal 2.
- **Run token:** `{ run, solved, last, iat }`, HMAC-SHA-256 signed with `ESCAPE_SECRET` (6 h max). A tampered token means an empty run.
- **No persistence:**
  - The token rides in a **session cookie** (`cyber_run`: HttpOnly, SameSite=Strict, Secure in production, no Max-Age, so it is never written to disk as a persistent cookie). There is no localStorage.
  - Every load of `/cyber-escape/` replaces it with a **new empty run**, so each door opening starts from zero.
  - Why a cookie and not a header: their clue links open in new tabs (`target=_blank`), and a header can't follow a link.
- **Rate limit:** 1 answer per second per run (their rule, 429 « Trop rapide ») plus 10 per minute per IP (per isolate).
- **Flag:** returned by `/api/state` only when the 3 portals are solved in the run. Override it with env `CYBER_FLAG` (default `NDI{NUIT_BLANCHE_RESOLUE}`).
- **Errors:** go through the shared logger and into **Museum Watch** (D1). `/api/*` errors are reported by `_middleware.js`; `/admin-fake`, `/sauvegarde-2026.txt` and `/cyber-escape/` are reported by `cyberRoute` (component `cyber-escape`). Answers and tokens are never logged, and `watch.js` strips them as well.

## Test locally

`npm run dev:full` (Vite proxies `/cyber-escape`, `/admin-fake`, `/sauvegarde-2026.txt` and `/api` to wrangler). Needs `ESCAPE_SECRET` (16+ characters) in `.dev.vars`. Solutions for the jury: [SOLUTIONS.md](SOLUTIONS.md).

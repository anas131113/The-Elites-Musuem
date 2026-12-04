// GET /sauvegarde-2026.txt: Cyber Escape door 2 clue (their text), after door 1.
import { cyberRoute, readRun, text, lockedPage } from './_lib/cyber.js';

export const onRequestGet = cyberRoute('cyber-escape/backup', async ({ request, secret }) =>
    ((await readRun(request, secret)).solved >= 1
        ? text('sauvegarde automatique\nmot de passe porte 2 : OMBRE\n', 200, 'text/plain; charset=utf-8')
        : lockedPage()));

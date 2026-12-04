// POST /api/reset: Cyber Escape (their Flask route): forget the run.
import { cyberRoute, clearRunCookie, jsonRes } from '../_lib/cyber.js';

export const onRequestPost = cyberRoute('cyber-escape/reset', async () => {
    const headers = new Headers();
    clearRunCookie(headers);
    return jsonRes({ ok: true }, 200, headers);
});

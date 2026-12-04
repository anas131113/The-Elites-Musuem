// GET /cyber-escape/: their page (public/cyber-escape/index.html) + a FRESH run each load,
// so every door opening starts from zero (no persistence).
import { cyberRoute, newRun, setRunCookie } from '../_lib/cyber.js';

export const onRequestGet = cyberRoute('cyber-escape/page', async ({ request, next, secret }) => {
    const res = await next();
    if (!res.ok) return res;
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'no-store');
    await setRunCookie(out.headers, request, newRun(), secret);
    return out;
});

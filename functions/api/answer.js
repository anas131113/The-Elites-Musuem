// POST /api/answer { door, answer }: Cyber Escape (their Flask route, same JSON).
// Hash check, server order, 1 s per run + 10/min per IP. Never logs answers.
import { DOORS, cyberRoute, readRun, setRunCookie, checkAnswer, ipLimited, jsonRes } from '../_lib/cyber.js';
import { logWarn } from '../_lib/logger.js';

export const onRequestPost = cyberRoute('cyber-escape/answer', async ({ request, secret, requestId }) => {
    let data = {};
    try { data = (await request.json()) || {}; } catch { /* their get_json(silent=True) */ }
    const door = data.door;
    const ans = data.answer ?? '';
    if (!Number.isInteger(door) || typeof ans !== 'string' || ans.length > 64) {
        return jsonRes({ error: 'Requête invalide.' }, 400);
    }
    const run = await readRun(request, secret);
    const n = run.solved;
    if (door !== n + 1 || door > DOORS.length) {
        return jsonRes({ error: "Cette porte n'est pas accessible." }, 403);
    }
    const now = Date.now();
    if (now - run.last < 1000 || ipLimited(request.headers.get('CF-Connecting-IP'), now)) {
        logWarn({ component: 'cyber-escape/answer', requestId, message: 'rate limited', details: { door } });
        return jsonRes({ error: 'Trop rapide : attendez une seconde.' }, 429);
    }
    run.last = now;
    const headers = new Headers();
    const correct = await checkAnswer(n, ans);
    if (correct) run.solved = n + 1;
    await setRunCookie(headers, request, run, secret);
    return jsonRes({ correct }, 200, headers);
});

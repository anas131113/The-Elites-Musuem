// POST /api/escape/submit  { puzzle: 1|2|3, answer: string }  + header X-Escape-Run: <run token>
// Checks a Cyber Escape answer SERVER-SIDE. The client never decides.
//  - answers compared as SHA-256(trim+lowercase) against stored hashes
//  - no persistence: progress (solved puzzles) lives in the signed run token
//    from POST /api/escape/start (HMAC, env ESCAPE_SECRET), kept in browser
//    memory only; missing / tampered / expired token → 403
//  - order enforced: puzzle N refused (403) until N-1 is solved in this run
//  - rate limit: 5 attempts / minute per client IP, independent of the run
//    (a refresh can't reset it) → 429 + Retry-After
//  - response: { correct, solved, next, token } (+ reward = INV-2039 when all 3 are solved)
// Every error goes through the shared logger (functions/_lib/logger.js).
import { getRequestId, json, jsonError, readJson } from '../../_lib/http.js';
import { logError, logWarn, errorDetails } from '../../_lib/logger.js';
import { PUZZLE_COUNT, RUN_HEADER, checkAnswer, signRun, verifyRun, rateLimit, nextPuzzle } from '../../_lib/escape.js';
import inv2039 from '../../_data/inv-2039.json' with { type: 'json' };

const COMPONENT = 'escape/submit';

const reward = () => ({
    id: inv2039.id,
    title: inv2039.title,
    year: inv2039.year,
    shortDescription: inv2039.shortDescription,
    description: inv2039.description,
});

export async function onRequestPost({ request, env }) {
    const requestId = getRequestId(request);
    try {
        const secret = env?.ESCAPE_SECRET;
        if (!secret || secret.length < 16) {
            logError({ component: COMPONENT, requestId, message: 'ESCAPE_SECRET missing or too short (min 16 chars)' });
            return jsonError(500, 'Serveur mal configuré.', requestId);
        }

        const body = await readJson(request);
        const puzzle = Number(body?.puzzle);
        const answer = body?.answer;
        if (!Number.isInteger(puzzle) || puzzle < 1 || puzzle > PUZZLE_COUNT || typeof answer !== 'string' || answer.length > 100) {
            logWarn({ component: COMPONENT, requestId, message: 'invalid request body' });
            return jsonError(400, 'Requête invalide.', requestId);
        }

        // Rate limit first, per IP: no token juggling can bypass it
        const ip = request.headers.get('CF-Connecting-IP') || null;
        const rl = rateLimit(ip);
        if (rl.limited) {
            logWarn({ component: COMPONENT, requestId, message: 'rate limited', details: { puzzle } });
            return json({ ok: false, error: 'rate_limited', retryAfter: rl.retryAfter, requestId }, {
                status: 429, requestId, headers: { 'Retry-After': String(rl.retryAfter) },
            });
        }

        const raw = request.headers.get(RUN_HEADER);
        const run = await verifyRun(raw, secret);
        if (!run) {
            if (raw) logWarn({ component: COMPONENT, requestId, message: 'run token rejected (bad signature or expired)' });
            return json({ ok: false, error: 'run', requestId }, { status: 403, requestId });
        }

        if (puzzle > 1 && !run.solved.includes(puzzle - 1)) {
            return json({ ok: false, error: 'order', solved: run.solved, next: nextPuzzle(run.solved), requestId }, { status: 403, requestId });
        }

        const correct = await checkAnswer(puzzle, answer);
        if (correct && !run.solved.includes(puzzle)) run.solved = [...run.solved, puzzle].sort();

        const payload = { ok: true, correct, solved: run.solved, next: nextPuzzle(run.solved), token: await signRun(run, secret), requestId };
        if (run.solved.length === PUZZLE_COUNT) payload.reward = reward();
        return json(payload, { requestId });
    } catch (err) {
        logError({ component: COMPONENT, requestId, message: 'unexpected error', details: errorDetails(err) });
        return jsonError(500, 'Erreur du serveur.', requestId);
    }
}

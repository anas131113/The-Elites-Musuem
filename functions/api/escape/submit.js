// POST /api/escape/submit  { puzzle: 1|2|3, answer: string }
// Checks a Cyber Escape answer SERVER-SIDE. The client never decides.
//  - answers compared as SHA-256(trim+lowercase) against stored hashes
//  - order enforced: puzzle N refused (403) until N-1 is solved
//  - progress kept in an HMAC-signed, HttpOnly, SameSite=Lax cookie (secret: env ESCAPE_SECRET; Secure on HTTPS)
//  - rate limit: 5 attempts / minute per client (cookie) and per IP → 429 + Retry-After
//  - response: { correct, solved, next } (+ reward = INV-2039 when all 3 are solved)
// Every error goes through the shared logger (functions/_lib/logger.js).
import { getRequestId, json, jsonError, readJson } from '../../_lib/http.js';
import { logError, logWarn, errorDetails } from '../../_lib/logger.js';
import {
    PUZZLE_COUNT, checkAnswer, signState, verifyState, readCookie, cookieHeader, rateLimit, nextPuzzle,
} from '../../_lib/escape.js';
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

        const raw = readCookie(request);
        let state = await verifyState(raw, secret);
        if (raw && !state) logWarn({ component: COMPONENT, requestId, message: 'progress cookie rejected (bad signature)' });
        state = state || { solved: [], attempts: [] };

        // Order first (doesn't use up an attempt)
        if (puzzle > 1 && !state.solved.includes(puzzle - 1)) {
            return json({ ok: false, error: 'order', solved: state.solved, next: nextPuzzle(state.solved), requestId }, {
                status: 403, requestId,
                headers: { 'Set-Cookie': cookieHeader(await signState(state, secret), request) },
            });
        }

        // Real client IP on Cloudflare only (X-Forwarded-For is spoofable); none → cookie-only limit
        const ip = request.headers.get('CF-Connecting-IP') || null;
        const rl = rateLimit(state, ip);
        if (rl.limited) {
            logWarn({ component: COMPONENT, requestId, message: 'rate limited', details: { puzzle } });
            return json({ ok: false, error: 'rate_limited', retryAfter: rl.retryAfter, requestId }, {
                status: 429, requestId,
                headers: { 'Retry-After': String(rl.retryAfter), 'Set-Cookie': cookieHeader(await signState(state, secret), request) },
            });
        }

        const correct = await checkAnswer(puzzle, answer);
        if (correct && !state.solved.includes(puzzle)) state.solved = [...state.solved, puzzle].sort();

        const done = state.solved.length === PUZZLE_COUNT;
        const payload = { ok: true, correct, solved: state.solved, next: nextPuzzle(state.solved), requestId };
        if (done) payload.reward = reward();

        return json(payload, {
            requestId,
            headers: { 'Set-Cookie': cookieHeader(await signState(state, secret), request) },
        });
    } catch (err) {
        logError({ component: COMPONENT, requestId, message: 'unexpected error', details: errorDetails(err) });
        return jsonError(500, 'Erreur du serveur.', requestId);
    }
}

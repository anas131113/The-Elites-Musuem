// POST /api/escape/start → { ok, token }
// A new Cyber Escape run from zero. The browser keeps the token in memory only
// (a refresh = a new run) and sends it in the X-Escape-Run header to /submit.
// Also expires the progress cookie of the first version.
import { getRequestId, json, jsonError } from '../../_lib/http.js';
import { logError, errorDetails } from '../../_lib/logger.js';
import { newRun, signRun, expireOldCookie } from '../../_lib/escape.js';

const COMPONENT = 'escape/start';

export async function onRequestPost({ request, env }) {
    const requestId = getRequestId(request);
    try {
        const secret = env?.ESCAPE_SECRET;
        if (!secret || secret.length < 16) {
            logError({ component: COMPONENT, requestId, message: 'ESCAPE_SECRET missing or too short (min 16 chars)' });
            return jsonError(500, 'Serveur mal configuré.', requestId);
        }
        const token = await signRun(newRun(), secret);
        return json({ ok: true, token, requestId }, { requestId, headers: { 'Set-Cookie': expireOldCookie() } });
    } catch (err) {
        logError({ component: COMPONENT, requestId, message: 'unexpected error', details: errorDetails(err) });
        return jsonError(500, 'Erreur du serveur.', requestId);
    }
}

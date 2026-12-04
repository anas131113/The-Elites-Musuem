// GET /api/watch/api/stats: monitoring wall aggregates (public, no messages):
// errors per minute (30 min), per component and top causes (24 h), spike alert.
import { getRequestId, json, jsonError } from '../../../_lib/http.js';
import { logError, errorDetails } from '../../../_lib/logger.js';
import { computeStats } from '../../../_lib/watch.js';

export async function onRequestGet({ request, env }) {
    const requestId = getRequestId(request);
    if (!env?.WATCH_DB) return jsonError(503, 'Monitoring storage not configured (WATCH_DB).', requestId);
    try {
        return json({ ok: true, ...(await computeStats(env.WATCH_DB)), requestId }, { requestId });
    } catch (err) {
        logError({ component: 'watch/stats', requestId, message: 'D1 query failed', details: errorDetails(err) });
        return jsonError(500, 'Storage error.', requestId);
    }
}

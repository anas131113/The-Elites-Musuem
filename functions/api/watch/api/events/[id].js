// GET /api/watch/api/events/:id  (admin) one report with its full trace + every event
// sharing its request id / correlation id (browser ↔ server).
import { getRequestId, json, jsonError } from '../../../../_lib/http.js';
import { logError, errorDetails } from '../../../../_lib/logger.js';
import { adminAuth, adminRow, ensureSchema } from '../../../../_lib/watch.js';

export async function onRequestGet({ request, env, params }) {
    const requestId = getRequestId(request);
    const auth = adminAuth(request, env);
    if (auth === 'missing-config') return jsonError(503, 'WATCH_ADMIN_KEY is not set on the server.', requestId);
    if (auth !== 'ok') return jsonError(401, 'Unauthorized.', requestId);
    if (!env?.WATCH_DB) return jsonError(503, 'Monitoring storage not configured (WATCH_DB).', requestId);
    try {
        await ensureSchema(env.WATCH_DB);
        const row = await env.WATCH_DB.prepare('SELECT * FROM watch_events WHERE id = ?').bind(String(params.id).slice(0, 40)).first();
        if (!row) return jsonError(404, 'Not found.', requestId);
        const ids = [row.request_id, row.correlation_id].filter(Boolean);
        let related = [];
        if (ids.length) {
            const marks = ids.map(() => '?').join(',');
            ({ results: related } = await env.WATCH_DB
                .prepare(`SELECT * FROM watch_events WHERE id != ? AND (request_id IN (${marks}) OR correlation_id IN (${marks})) ORDER BY ts`)
                .bind(row.id, ...ids, ...ids).all());
        }
        return json({ ok: true, event: adminRow(row), related: related.map(adminRow), requestId }, { requestId });
    } catch (err) {
        logError({ component: 'watch/event', requestId, message: 'D1 query failed', details: errorDetails(err) });
        return jsonError(500, 'Storage error.', requestId);
    }
}

// Museum Watch (Logs défi), same-origin service at /api/watch (VITE_MUSEUM_WATCH_URL default).
//   POST /api/watch/api/events   one report from the team's browser collector → D1 (public, rate-limited, sanitized)
//   GET  /api/watch/api/events   admin search: ?component=&severity=&room=&q=&from=&to=&limit=  (Bearer WATCH_ADMIN_KEY)
import { getRequestId, json, jsonError } from '../../../_lib/http.js';
import { logError, logWarn, errorDetails } from '../../../_lib/logger.js';
import { MAX_BODY, normalize, storeEvent, ingestLimited, adminAuth, adminRow, ensureSchema } from '../../../_lib/watch.js';

const COMPONENT = 'watch/events';

export async function onRequestPost({ request, env }) {
    const requestId = getRequestId(request);
    if (!env?.WATCH_DB) return jsonError(503, 'Monitoring storage not configured (WATCH_DB).', requestId);
    if (ingestLimited(request.headers.get('CF-Connecting-IP'))) {
        return json({ ok: false, error: 'rate_limited', requestId }, { status: 429, requestId, headers: { 'Retry-After': '30' } });
    }
    const text = await request.text().catch(() => '');
    if (!text || text.length > MAX_BODY) return jsonError(413, 'Report too large or empty.', requestId);
    let body;
    try { body = JSON.parse(text); } catch { return jsonError(400, 'Invalid JSON.', requestId); }
    const reports = Array.isArray(body) ? body.slice(0, 20) : [body]; // their collector sends one; batches accepted
    try {
        for (const report of reports) await storeEvent(env.WATCH_DB, normalize(report, { env, request }));
        return json({ ok: true, stored: reports.length, requestId }, { status: 202, requestId });
    } catch (err) {
        logError({ component: COMPONENT, requestId, message: 'D1 write failed', details: errorDetails(err) });
        return jsonError(500, 'Storage error.', requestId);
    }
}

export async function onRequestGet({ request, env }) {
    const requestId = getRequestId(request);
    const auth = adminAuth(request, env);
    if (auth === 'missing-config') return jsonError(503, 'WATCH_ADMIN_KEY is not set on the server.', requestId);
    if (auth !== 'ok') { logWarn({ component: COMPONENT, requestId, message: 'admin access denied' }); return jsonError(401, 'Unauthorized.', requestId); }
    if (!env?.WATCH_DB) return jsonError(503, 'Monitoring storage not configured (WATCH_DB).', requestId);

    const p = new URL(request.url).searchParams;
    const where = [];
    const args = [];
    for (const field of ['component', 'severity', 'room', 'type', 'source']) {
        const v = p.get(field);
        if (v) { where.push(`${field} = ?`); args.push(v.slice(0, 60)); }
    }
    const from = Date.parse(p.get('from') || '') || Date.now() - 24 * 3600000;
    const to = Date.parse(p.get('to') || '') || Date.now() + 60000;
    where.push('ts >= ? AND ts <= ?'); args.push(from, to);
    const q = (p.get('q') || '').slice(0, 80);
    if (q) {
        where.push('(message LIKE ? OR stack LIKE ? OR route LIKE ? OR file LIKE ? OR cause LIKE ? OR request_id = ?)');
        args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, q);
    }
    const limit = Math.min(200, Math.max(1, Number(p.get('limit')) || 100));
    try {
        await ensureSchema(env.WATCH_DB);
        const { results } = await env.WATCH_DB
            .prepare(`SELECT * FROM watch_events WHERE ${where.join(' AND ')} ORDER BY ts DESC LIMIT ${limit}`)
            .bind(...args).all();
        return json({ ok: true, events: results.map(adminRow), requestId }, { requestId });
    } catch (err) {
        logError({ component: COMPONENT, requestId, message: 'D1 query failed', details: errorDetails(err) });
        return jsonError(500, 'Storage error.', requestId);
    }
}

// GET /api/watch/api/public/summary: what the team's 3D room (WatchRoom.jsx) polls.
// Shape (their contract): { service, database, rooms: [{ room, level, errors }],
//   latest: [{ timestamp, severity, room, category }], open, critical, errors,
//   activity: [{ hour, errors }] (24 h, UTC), components: [{ component_name, errors }] } + stats.
// Public and sanitized: aggregates and categories only (no message, trace or ids).
import { getRequestId, json } from '../../../../_lib/http.js';
import { logError, errorDetails } from '../../../../_lib/logger.js';
import { ensureSchema, publicRow, computeStats } from '../../../../_lib/watch.js';

const ROOM_IDS = ['gallery', 'studio', 'about', 'contact', 'logs'];

export async function onRequestGet({ request, env }) {
    const requestId = getRequestId(request);
    if (!env?.WATCH_DB) {
        return json({ service: 'healthy', database: 'not configured', rooms: [], latest: [], open: 0, critical: 0, errors: 0, activity: [], components: [], requestId }, { requestId });
    }
    const db = env.WATCH_DB;
    const now = Date.now();
    try {
        await ensureSchema(db);
        const [perRoom, latest, groups, hourly, components] = await db.batch([
            db.prepare(`SELECT room, SUM(count) AS errors,
                          MAX(CASE WHEN ts > ? AND severity = 'critical' THEN 2 WHEN ts > ? THEN 1 ELSE 0 END) AS level
                        FROM watch_events WHERE ts > ? GROUP BY room`).bind(now - 15 * 60000, now - 15 * 60000, now - 24 * 3600000),
            db.prepare('SELECT * FROM watch_events WHERE ts > ? ORDER BY ts DESC LIMIT 20').bind(now - 24 * 3600000),
            db.prepare(`SELECT COUNT(DISTINCT fingerprint) AS open,
                          COUNT(DISTINCT CASE WHEN severity = 'critical' THEN fingerprint END) AS critical
                        FROM watch_events WHERE ts > ?`).bind(now - 24 * 3600000),
            db.prepare(`SELECT (ts / 3600000) AS h, SUM(count) AS errors FROM watch_events
                        WHERE ts > ? GROUP BY h`).bind(now - 24 * 3600000),
            db.prepare(`SELECT component AS component_name, SUM(count) AS errors FROM watch_events
                        WHERE ts > ? GROUP BY component ORDER BY errors DESC LIMIT 5`).bind(now - 24 * 3600000),
        ]);
        const perHour = Object.fromEntries(hourly.results.map((r) => [r.h, r.errors]));
        const nowHour = Math.floor(now / 3600000);
        const activity = Array.from({ length: 24 }, (_, i) => {
            const h = nowHour - 23 + i;
            return { hour: `${String(new Date(h * 3600000).getUTCHours()).padStart(2, '0')}:00`, errors: perHour[h] ?? 0 };
        });
        const byRoom = Object.fromEntries(perRoom.results.map((r) => [r.room, r]));
        const stats = await computeStats(db, now);
        return json({
            service: 'healthy',
            database: 'healthy',
            rooms: [...new Set([...ROOM_IDS, ...Object.keys(byRoom)])].map((room) => ({
                room, level: byRoom[room]?.level ?? 0, errors: byRoom[room]?.errors ?? 0,
            })),
            latest: latest.results.map(publicRow),
            errors: perRoom.results.reduce((n, r) => n + r.errors, 0),
            activity,
            components: components.results,
            open: groups.results[0].open,
            critical: groups.results[0].critical,
            stats,
            generatedAt: new Date(now).toISOString(),
            requestId,
        }, { requestId });
    } catch (err) {
        logError({ component: 'watch/summary', requestId, message: 'D1 query failed', details: errorDetails(err) });
        return json({ service: 'healthy', database: 'unavailable', rooms: [], latest: [], open: 0, critical: 0, errors: 0, activity: [], components: [], requestId }, { status: 503, requestId });
    }
}

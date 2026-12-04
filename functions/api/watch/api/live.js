// GET /api/watch/api/live?since=<ms>  (admin, Bearer WATCH_ADMIN_KEY): REAL-TIME feed,
// Server-Sent Events. Every 2 s, new / updated reports (ts > cursor) are pushed as
// `event: events`, plus fresh stats. The stream ends after ~25 s; the client
// reconnects with the last cursor (no event is lost: the cursor is a timestamp).
import { getRequestId, jsonError } from '../../../_lib/http.js';
import { adminAuth, adminRow, ensureSchema, computeStats } from '../../../_lib/watch.js';

const TICK_MS = 2000;
const LIFETIME_MS = 25000;

export async function onRequestGet({ request, env }) {
    const requestId = getRequestId(request);
    const auth = adminAuth(request, env);
    if (auth === 'missing-config') return jsonError(503, 'WATCH_ADMIN_KEY is not set on the server.', requestId);
    if (auth !== 'ok') return jsonError(401, 'Unauthorized.', requestId);
    if (!env?.WATCH_DB) return jsonError(503, 'Monitoring storage not configured (WATCH_DB).', requestId);

    const db = env.WATCH_DB;
    let cursor = Number(new URL(request.url).searchParams.get('since')) || Date.now() - 60000;
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const enc = new TextEncoder();
    const send = (event, data) => writer.write(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

    (async () => {
        const end = Date.now() + LIFETIME_MS;
        try {
            await ensureSchema(db);
            await writer.write(enc.encode('retry: 1000\n\n'));
            while (Date.now() < end) {
                const { results } = await db.prepare('SELECT * FROM watch_events WHERE ts > ? ORDER BY ts LIMIT 100').bind(cursor).all();
                if (results.length) {
                    cursor = results[results.length - 1].ts;
                    await send('events', { cursor, events: results.map(adminRow) });
                    await send('stats', await computeStats(db));
                } else {
                    await writer.write(enc.encode(`: keep-alive ${cursor}\n\n`));
                }
                await new Promise((r) => setTimeout(r, TICK_MS));
            }
            await send('cursor', { cursor });
        } catch {
            /* client gone or D1 error: the client reconnects */
        } finally {
            await writer.close().catch(() => {});
        }
    })();

    return new Response(readable, {
        headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Request-Id': requestId,
        },
    });
}

/**
 * Museum Watch (Logs défi): server side, stored in Cloudflare D1 (binding WATCH_DB).
 *
 * Receives the reports of the team's browser collector (src/museumWatch/collector.js)
 * and of the Pages middleware (functions/api/_middleware.js), sanitizes them AGAIN,
 * groups repeats, adds a rule-based "likely cause" and keeps 7 days.
 * Routes: functions/api/watch/api/* (see docs/MUSEUM_WATCH.md, "Version intégrée").
 *
 * This file exports no onRequest* handler, so Pages does not turn it into a route.
 */
/** Constant-time string compare (admin key). */
function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}

export const RETENTION_MS = 7 * 24 * 3600 * 1000;
export const MAX_BODY = 16 * 1024;                 // bytes per ingested report
const GROUP_WINDOW_MS = 60 * 1000;                 // same error again within 1 min → count++
const INGEST_RATE = { max: 120, windowMs: 60_000 }; // reports / minute / client IP

const SCHEMA = [
    `CREATE TABLE IF NOT EXISTS watch_events (
      id TEXT PRIMARY KEY, ts INTEGER NOT NULL, first_ts INTEGER NOT NULL,
      severity TEXT NOT NULL, source TEXT, component TEXT NOT NULL, room TEXT NOT NULL,
      type TEXT NOT NULL, message TEXT, stack TEXT, file TEXT, route TEXT,
      line INTEGER, col INTEGER, status INTEGER, request_id TEXT, correlation_id TEXT,
      user_action TEXT, environment TEXT, version TEXT, user_agent TEXT, cause TEXT,
      fingerprint TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1)`,
    'CREATE INDEX IF NOT EXISTS watch_events_ts ON watch_events (ts)',
    'CREATE INDEX IF NOT EXISTS watch_events_component ON watch_events (component)',
    'CREATE INDEX IF NOT EXISTS watch_events_severity ON watch_events (severity)',
    'CREATE INDEX IF NOT EXISTS watch_events_request ON watch_events (request_id)',
    'CREATE INDEX IF NOT EXISTS watch_events_fingerprint ON watch_events (fingerprint, ts)',
];

let schemaReady = null;
/** Same schema as migrations/0001_logs.sql, created if missing (once per isolate). */
export function ensureSchema(db) {
    if (!schemaReady) {
        schemaReady = db.batch(SCHEMA.map((sql) => db.prepare(sql))).catch((err) => {
            schemaReady = null;
            throw err;
        });
    }
    return schemaReady;
}

// ---- Privacy: second sanitization, server side ------------------------------

// Cyber Escape answers (current game + the retired one): never stored in the logs
const ANSWERS = ['lumiere', 'ombre', '203.0.113.42', 'chronos', 'inv-2039', '185.23.44.12@03:17', '185.23.44.12'];
const PATTERNS = [
    [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]'],
    [/\b(?:authorization|cookie|set-cookie|x-escape-run)\s*[:=]\s*[^\s,;]+(?:\s+[^\s,;]+)?/gi, '[header]'],
    [/\bbearer\s+[\w.~+/=-]+/gi, 'Bearer [token]'],
    [/\bgsk_[\w-]+/gi, '[api-key]'],
    [/\b(?:sk|pk|rk)[-_][\w-]{16,}/g, '[api-key]'],
    [/\b(?:ESCAPE_SECRET|GROQ_API_KEY|WATCH_ADMIN_KEY|WATCH_SERVER_KEY)\b\s*[:=]?\s*\S*/g, '[secret]'],
    [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, '[token]'],                // JWT / escape run token
    [/\b[A-Za-z0-9_-]{32,}\.[A-Za-z0-9_-]{16,}\b/g, '[token]'],     // body.signature tokens
    [/\b[a-f0-9]{32,}\b/gi, '[hex]'],
    [/([?&](?:token|key|secret|password|session|code|auth)[^=&]*=)[^&\s]*/gi, '$1[redacted]'],
];

/** Remove personal data, secrets, tokens and escape answers from free text. */
export function scrub(text, env = {}, max = 2000) {
    if (text === undefined || text === null) return null;
    let s = String(text).slice(0, max * 2);
    for (const secret of [env.ESCAPE_SECRET, env.GROQ_API_KEY, env.WATCH_ADMIN_KEY, env.WATCH_SERVER_KEY]) {
        if (secret && secret.length >= 8) s = s.split(secret).join('[secret]');
    }
    for (const [re, to] of PATTERNS) s = s.replace(re, to);
    for (const a of ANSWERS) s = s.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[answer]');
    return s.slice(0, max);
}

/** URL / path without origin, query or fragment. */
export function pathOnly(value) {
    if (!value) return null;
    try {
        const u = new URL(String(value), 'https://museum.invalid');
        return scrub(u.pathname, {}, 300);
    } catch {
        return null;
    }
}

const label = (v, fallback, max = 60) => (/^[a-zA-Z0-9_.:-]{1,100}$/.test(v ?? '') ? String(v).slice(0, max) : fallback);
const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const uuid = (v) => (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v ?? '') ? v.toLowerCase() : null);
const SEVERITIES = ['info', 'warning', 'error', 'critical'];

// ---- Likely cause (rule-based) ---------------------------------------------

export function likelyCause({ type = '', status, message = '', file = '' }) {
    const t = `${type} ${message}`;
    if (/timeout/i.test(t)) return 'Service externe lent ou indisponible';
    if (/WebGL/i.test(type)) return 'GPU / mémoire graphique saturée (contexte WebGL perdu)';
    if (/DynamicImport/i.test(type)) return 'Nouvelle version déployée : recharger la page';
    if (/AssetLoad/i.test(type) || (status === 404 && file)) return 'Fichier manquant (chemin ou déploiement)';
    if (/MuseumUpstream/.test(type)) return "Fournisseur IA en échec : repli sur les règles locales";
    if (/MuseumStream/.test(type)) return 'Pipeline DocAgent interrompu en cours de réponse';
    if (/CatalogueLoad/.test(type)) return 'Catalogue (Sanity) indisponible';
    if (/NetworkError/.test(type)) return 'Réseau coupé ou serveur injoignable';
    if (status === 429) return 'Limite de requêtes atteinte';
    if (status === 401 || status === 403) return 'Accès refusé (clé ou jeton invalide / expiré)';
    if (status === 404) return 'Route ou fichier introuvable';
    if (status === 503) return 'Service indisponible (fonctions arrêtées ou en maintenance)';
    if (status >= 500 || /MuseumHttp/.test(type)) return 'Erreur du serveur : voir le rapport serveur (même request id)';
    if (/ReactRender|UndefinedProperty/.test(type)) return "Bug d'affichage : valeur manquante dans un composant";
    if (/UnhandledPromise/.test(type)) return 'Promesse rejetée non gérée';
    return 'Cause à analyser : voir la trace';
}

const spaced = (type) => type.replace(/([a-z])([A-Z])/g, '$1 $2');
/** Text shown in their room's list ("category" field): type · likely cause. */
export const categoryOf = (row) => `${spaced(row.type)} · ${row.cause}`;

// ---- Normalize one report (browser collector or server) ---------------------

export function normalize(input, { env, request, server = false }) {
    const r = input && typeof input === 'object' ? input : {};
    const type = label(r.type, 'RuntimeError');
    const status = int(r.status, 100, 599);
    const file = pathOnly(r.file);
    const route = pathOnly(r.route);
    const row = {
        id: uuid(r.id) || crypto.randomUUID(),
        severity: SEVERITIES.includes(r.severity) ? r.severity : 'error',
        source: server ? 'server' : label(r.source, 'browser', 20),
        component: label(r.component, server ? 'museum-api' : 'browser'),
        room: label(r.room, 'unknown', 30),
        type,
        message: scrub(r.message || spaced(type), env, 300),
        stack: scrub(r.stack, env, 2000),
        file,
        route,
        line: int(r.line, 0, 1e7),
        col: int(r.column ?? r.col, 0, 1e7),
        status,
        request_id: uuid(r.requestId),
        correlation_id: uuid(r.correlationId),
        user_action: r.userAction ? scrub(r.userAction, env, 120) : null,
        environment: label(r.environment, null, 20),
        version: label(r.version, null, 40),
        user_agent: server ? null : (request?.headers.get('User-Agent') || '').slice(0, 200) || null,
    };
    row.cause = likelyCause({ type, status, message: row.message, file });
    return row;
}

async function fingerprintOf(row) {
    const key = JSON.stringify([row.room, row.component, row.type, row.file, row.line, row.route, row.status]);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Store a normalized report: repeats of the same error within a minute
 * increment `count` (same row, ts updated); deletes rows older than 7 days.
 */
export async function storeEvent(db, row, now = Date.now()) {
    await ensureSchema(db);
    row.fingerprint = await fingerprintOf(row);
    const recent = await db
        .prepare('SELECT id FROM watch_events WHERE fingerprint = ? AND ts > ? AND (request_id IS ? OR ? IS NULL) ORDER BY ts DESC LIMIT 1')
        .bind(row.fingerprint, now - GROUP_WINDOW_MS, row.request_id, row.request_id)
        .first();
    const ops = [db.prepare('DELETE FROM watch_events WHERE ts < ?').bind(now - RETENTION_MS)];
    if (recent && !row.request_id) {
        ops.push(db.prepare('UPDATE watch_events SET count = count + 1, ts = ? WHERE id = ?').bind(now, recent.id));
    } else {
        ops.push(db.prepare(
            `INSERT OR IGNORE INTO watch_events (id, ts, first_ts, severity, source, component, room, type, message, stack,
              file, route, line, col, status, request_id, correlation_id, user_action, environment, version, user_agent,
              cause, fingerprint, count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
        ).bind(row.id, now, now, row.severity, row.source, row.component, row.room, row.type, row.message, row.stack,
            row.file, row.route, row.line, row.col, row.status, row.request_id, row.correlation_id, row.user_action,
            row.environment, row.version, row.user_agent, row.cause, row.fingerprint));
    }
    await db.batch(ops);
    return row;
}

// ---- Ingest rate limit (per client IP, best effort per isolate) -------------

const hits = new Map();
export function ingestLimited(ip, now = Date.now()) {
    const key = ip || 'local';
    const list = (hits.get(key) || []).filter((t) => t > now - INGEST_RATE.windowMs);
    if (list.length >= INGEST_RATE.max) { hits.set(key, list); return true; }
    list.push(now);
    hits.set(key, list);
    if (hits.size > 5000) hits.clear();
    return false;
}

// ---- Admin auth (WATCH_ADMIN_KEY, server-side only) --------------------------

/** 'ok' | 'missing-config' | 'denied' */
export function adminAuth(request, env) {
    const key = env?.WATCH_ADMIN_KEY;
    if (!key || key.length < 16) return 'missing-config';
    const header = request.headers.get('Authorization') || '';
    const given = header.startsWith('Bearer ') ? header.slice(7) : '';
    return given && safeEqual(given, key) ? 'ok' : 'denied';
}

/** Public view of a row (their room): no message, trace, file, request ids or user agent. */
export const publicRow = (r) => ({
    timestamp: new Date(r.ts).toISOString(),
    severity: r.severity,
    room: r.room,
    component: r.component,
    category: categoryOf(r),
    count: r.count,
});

/** Admin view of a row. */
export const adminRow = (r) => ({
    id: r.id,
    timestamp: new Date(r.ts).toISOString(),
    firstSeen: new Date(r.first_ts).toISOString(),
    severity: r.severity,
    source: r.source,
    component: r.component,
    room: r.room,
    type: r.type,
    message: r.message,
    cause: r.cause,
    category: categoryOf(r),
    file: r.file,
    route: r.route,
    line: r.line,
    column: r.col,
    status: r.status,
    requestId: r.request_id,
    correlationId: r.correlation_id,
    userAction: r.user_action,
    environment: r.environment,
    version: r.version,
    userAgent: r.user_agent,
    count: r.count,
    stack: r.stack,
});

/** Stats for the monitoring wall (aggregates only). */
export async function computeStats(db, now = Date.now()) {
    await ensureSchema(db);
    const [perMinute, byComponent, topCauses, last5, lastHour] = await db.batch([
        db.prepare(`SELECT (ts / 60000) * 60000 AS minute, SUM(count) AS count FROM watch_events
                    WHERE ts > ? GROUP BY minute ORDER BY minute`).bind(now - 30 * 60000),
        db.prepare(`SELECT component, SUM(count) AS count FROM watch_events WHERE ts > ?
                    GROUP BY component ORDER BY count DESC LIMIT 10`).bind(now - 24 * 3600000),
        db.prepare(`SELECT type, cause, SUM(count) AS count FROM watch_events WHERE ts > ?
                    GROUP BY type, cause ORDER BY count DESC LIMIT 8`).bind(now - 24 * 3600000),
        db.prepare('SELECT COALESCE(SUM(count), 0) AS n FROM watch_events WHERE ts > ?').bind(now - 5 * 60000),
        db.prepare('SELECT COALESCE(SUM(count), 0) AS n FROM watch_events WHERE ts > ? AND ts <= ?').bind(now - 65 * 60000, now - 5 * 60000),
    ]);
    const recent = last5.results[0].n;
    const baseline = lastHour.results[0].n / 12; // average per 5 minutes over the previous hour
    return {
        perMinute: perMinute.results.map((r) => ({ minute: new Date(r.minute).toISOString(), count: r.count })),
        byComponent: byComponent.results,
        topCauses: topCauses.results,
        last5min: recent,
        baselinePer5min: Math.round(baseline * 10) / 10,
        spike: recent >= 10 && recent > 3 * baseline,
    };
}

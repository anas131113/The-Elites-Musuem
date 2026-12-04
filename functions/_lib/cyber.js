/**
 * Cyber Escape (SALLE CYBER, after the 1337 keypad): port of the team's Flask app
 * (apps/cyber-escape-flask/app.py) to Cloudflare Pages Functions. Same routes,
 * same texts, same JSON shapes, so their page (public/cyber-escape/) runs unchanged.
 *
 * Security:
 *  - answers are stored only as SHA-256 of their normalization (no spaces,
 *    upper case, like their `norm`); never in public/ or the JS bundle
 *  - order enforced by the server (door N refused, 403, until N-1 is solved)
 *  - progress = signed run token (HMAC-SHA-256, env ESCAPE_SECRET), in a
 *    session cookie (HttpOnly, SameSite=Strict, no Max-Age, never stored on disk
 *    by design). It is REPLACED by a fresh run every time /cyber-escape/ loads,
 *    so each door opening starts from zero. Their clue links open in new tabs
 *    (no custom header possible there), which is why the cookie carries it.
 *  - rate limit: 1 answer / second per run (their rule) + 10 / minute per IP
 *  - the flag is returned only when the 3 doors are solved in this run
 * Every error goes through the shared logger and into Museum Watch (D1).
 */
import { logError, errorDetails } from './logger.js';
import { getRequestId } from './http.js';
import { normalize as watchNormalize, storeEvent } from './watch.js';

export const SITE_NAME = 'THE ELITES MUSEUM';
const DEFAULT_FLAG = 'NDI{NUIT_BLANCHE_RESOLUE}';
export const flagOf = (env) => env?.CYBER_FLAG || DEFAULT_FLAG;

export const COOKIE = 'cyber_run';
const RUN_MAX_AGE_MS = 6 * 3600 * 1000;

// Texts copied from their DOORS (app.py); answers replaced by hashes
export const DOORS = [
    {
        title: 'Portail 1 : Cryptographie',
        brief: `Un pirate a verrouillé ${SITE_NAME}. Il a laissé ce message sur le serveur. `
            + 'Retrouvez le mot de passe du premier portail.',
        payload: 'T2QgZm9oIGdoIG9kIHNydXdoIGh2dyBPWFBMSFVI',
        links: [],
        hint: 'Ça ressemble à du Base64. Une fois décodé, le texte a un décalage de César.',
    },
    {
        title: 'Portail 2 : Sécurité web',
        brief: "Le pirate a laissé une fausse page d'administration. Trouvez ce qu'il y cache.",
        payload: null,
        links: [{ label: "Ouvrir la page d'administration piratée", href: '/admin-fake' }],
        hint: "Le code source d'une page contient plus que ce qu'on voit. Essayez Ctrl+U.",
    },
    {
        title: 'Portail 3 : Forensique numérique',
        brief: "Voici le journal de connexion du serveur. Quelle est l'adresse IP du pirate ?",
        payload: null,
        links: [{ label: 'Consulter le journal auth.log', href: '/api/auth-log' }],
        hint: "Cherchez l'IP qui échoue beaucoup de fois, puis réussit.",
    },
];

/** SHA-256(norm(answer)) per door. Solutions for the jury: docs/escape/SOLUTIONS.md */
const ANSWER_HASHES = [
    '557022315efe45d6e46855aca3df5cc44d1d10c13c63a638daf6794fea8105cb',
    '3bbc481d11b18db8415868c5bb4d928da4be76a2bc77d58cec02c75258cfe6f0',
    '17af1cf3d1b5332c53349fc789abdc853bbeea7ed33eff727ff794ab741ccac9',
];

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const norm = (s) => String(s).split(/\s+/).join('').toUpperCase(); // their norm()

function safeEqual(a, b) {
    if (a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}

export async function checkAnswer(index, answer) {
    const h = hex(await crypto.subtle.digest('SHA-256', enc.encode(norm(answer))));
    return safeEqual(h, ANSWER_HASHES[index]);
}

// ---- Run token: base64url(JSON).base64url(HMAC)

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hmacKey = (secret) => crypto.subtle.importKey('raw', enc.encode(`cyber-escape:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export const newRun = () => ({ run: crypto.randomUUID(), solved: 0, last: 0, iat: Date.now() });

export async function signRun(run, secret) {
    const body = b64url(enc.encode(JSON.stringify(run)));
    return `${body}.${b64url(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)))}`;
}

async function verifyRun(token, secret, now = Date.now()) {
    if (typeof token !== 'string' || token.length > 1024 || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    try {
        if (!await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(body))) return null;
        const r = JSON.parse(new TextDecoder().decode(fromB64url(body)));
        if (typeof r.run !== 'string' || !Number.isFinite(r.iat) || now - r.iat > RUN_MAX_AGE_MS) return null;
        return { run: r.run, iat: r.iat, last: Number(r.last) || 0, solved: Math.min(DOORS.length, Math.max(0, Number.parseInt(r.solved, 10) || 0)) };
    } catch {
        return null;
    }
}

const cookieValue = (request) => /(?:^|;\s*)cyber_run=([^;]+)/.exec(request.headers.get('Cookie') || '')?.[1];

/** The current run (like Flask's session: missing or invalid = a new, empty run). */
export async function readRun(request, secret) {
    return (await verifyRun(cookieValue(request), secret)) || newRun();
}

export async function setRunCookie(headers, request, run, secret) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    headers.append('Set-Cookie', `${COOKIE}=${await signRun(run, secret)}; Path=/; HttpOnly; SameSite=Strict${secure}`);
}

export const clearRunCookie = (headers) => headers.append('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`);

// ---- Rate limit per IP (best effort, per isolate)
const ipHits = new Map();
export function ipLimited(ip, now = Date.now()) {
    const key = ip || 'unknown';
    const list = (ipHits.get(key) || []).filter((t) => t > now - 60_000);
    if (list.length >= 10) { ipHits.set(key, list); return true; }
    list.push(now);
    ipHits.set(key, list);
    if (ipHits.size > 5000) ipHits.clear();
    return false;
}

// ---- Responses (same shapes as Flask)
export const jsonRes = (data, status = 200, headers = new Headers()) => {
    headers.set('Content-Type', 'application/json');
    headers.set('Cache-Control', 'no-store');
    return new Response(JSON.stringify(data), { status, headers });
};

export const text = (body, status = 200, type = 'text/html; charset=utf-8') =>
    new Response(body, { status, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });

export const lockedPage = () => text("Accès refusé : ouvrez d'abord la porte précédente.", 403);

/**
 * Wraps a handler: ESCAPE_SECRET check, shared logger, and a Museum Watch report
 * for failures (routes outside /api are not seen by functions/api/_middleware.js).
 */
export const cyberRoute = (component, handler) => async (context) => {
    const { request, env } = context;
    const requestId = getRequestId(request);
    const fail = (message, err) => {
        logError({ component, requestId, message, ...(err ? { details: errorDetails(err) } : {}) });
        const outsideApi = !new URL(request.url).pathname.startsWith('/api/');
        if (outsideApi && env?.WATCH_DB) {
            const report = { source: 'server', type: 'MuseumHttpError', severity: 'critical', component: 'cyber-escape', room: 'contact', message, route: new URL(request.url).pathname, status: 500, requestId };
            context.waitUntil?.(storeEvent(env.WATCH_DB, watchNormalize(report, { env, server: true })).catch(() => {}));
        }
        return jsonRes({ error: 'Erreur du serveur.' }, 500, new Headers({ 'X-Request-ID': requestId }));
    };
    const secret = env?.ESCAPE_SECRET;
    if (!secret || secret.length < 16) return fail('ESCAPE_SECRET missing or too short (min 16 chars)');
    try {
        return await handler({ ...context, secret, requestId });
    } catch (err) {
        return fail('cyber escape handler failed', err);
    }
};

/**
 * Cyber Escape: server-side helpers (answers, signed run token, rate limit).
 * No persistence: a run lives in a token the browser keeps in memory only,
 * so a page refresh = a new run from zero.
 * This file exports no onRequest* handler, so Pages does not turn it into a route.
 *
 * Only SHA-256 hashes of the normalized answers are stored here, never the
 * answers themselves (jury solutions: docs/escape/SOLUTIONS.md).
 */
export const PUZZLE_COUNT = 3;

// sha256(normalize(answer)), normalize = trim + lowercase
export const ANSWER_HASHES = {
    1: 'e929eb14dda6dc481466fec08eda49836c0982a939b7e44a2fc5665013c5627a',
    2: '2f21a3c0729a45e57c852813797550d69ad112c4458713384b443ecc43e5c2fa',
    3: 'e3457a70be96fbe78440fabca88bc727faf5ed3eecd78040cd992d873730f5ac',
};

export const RATE_LIMIT = { max: 5, windowMs: 60_000 };
export const RUN_HEADER = 'X-Escape-Run';
export const RUN_MAX_AGE_MS = 12 * 3600 * 1000; // a run token older than this is refused
export const OLD_COOKIE = 'elites_escape'; // progress cookie of the first version: expired on /start

const enc = new TextEncoder();

export const normalize = (answer) => String(answer ?? '').trim().toLowerCase();

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text) {
    return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

/** Constant-time comparison of two equal-length hex strings. */
export function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export async function checkAnswer(puzzle, answer) {
    const expected = ANSWER_HASHES[puzzle];
    if (!expected) return false;
    return safeEqual(await sha256Hex(normalize(answer)), expected);
}

// ---- Run token: base64url(JSON) + "." + base64url(HMAC-SHA256) -------------
// Payload: { run: uuid, solved: [1,2,…], iat: ms }. Signed with ESCAPE_SECRET:
// the browser can carry it but not change it.

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function hmacKey(secret) {
    return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signRun(run, secret) {
    const body = b64url(enc.encode(JSON.stringify(run)));
    const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
    return `${body}.${b64url(sig)}`;
}

export const newRun = () => ({ run: crypto.randomUUID(), solved: [], iat: Date.now() });

/** Returns the run, or null when missing / tampered / malformed / too old. */
export async function verifyRun(token, secret, now = Date.now()) {
    if (typeof token !== 'string' || token.length > 2048 || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    try {
        const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(body));
        if (!ok) return null;
        const run = JSON.parse(new TextDecoder().decode(fromB64url(body)));
        if (typeof run.run !== 'string' || !Number.isFinite(run.iat) || now - run.iat > RUN_MAX_AGE_MS) return null;
        return {
            run: run.run,
            iat: run.iat,
            solved: Array.isArray(run.solved) ? run.solved.filter((n) => Number.isInteger(n) && n >= 1 && n <= PUZZLE_COUNT) : [],
        };
    } catch {
        return null;
    }
}

/** Expires the first version's progress cookie. */
export const expireOldCookie = () => `${OLD_COOKIE}=; Path=/api/escape; Max-Age=0; HttpOnly; SameSite=Lax`;

// ---- Rate limit: per client IP, independent of the run (best effort, per isolate)
// A refresh gives a new run token but NOT new attempts.

const ipAttempts = new Map(); // ip -> [timestamps]

/** Returns { limited, retryAfter } and records the attempt when allowed. */
export function rateLimit(ip, now = Date.now()) {
    const key = ip || 'unknown';
    const since = now - RATE_LIMIT.windowMs;
    const list = (ipAttempts.get(key) || []).filter((t) => t > since);
    if (list.length >= RATE_LIMIT.max) {
        ipAttempts.set(key, list);
        return { limited: true, retryAfter: Math.max(1, Math.ceil((list[0] + RATE_LIMIT.windowMs - now) / 1000)) };
    }
    list.push(now);
    ipAttempts.set(key, list);
    if (ipAttempts.size > 5000) ipAttempts.clear(); // memory guard
    return { limited: false, retryAfter: 0 };
}

export const nextPuzzle = (solved) => {
    for (let i = 1; i <= PUZZLE_COUNT; i++) if (!solved.includes(i)) return i;
    return null;
};

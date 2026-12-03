/**
 * Cyber Escape: server-side helpers (answers, signed progress cookie, rate limit).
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
export const COOKIE_NAME = 'elites_escape';
const COOKIE_MAX_AGE = 7 * 24 * 3600;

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

// ---- Signed cookie: base64url(JSON) + "." + base64url(HMAC-SHA256) ----------

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function hmacKey(secret) {
    return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signState(state, secret) {
    const body = b64url(enc.encode(JSON.stringify(state)));
    const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
    return `${body}.${b64url(sig)}`;
}

/** Returns the state, or null when missing / tampered / malformed. */
export async function verifyState(value, secret) {
    if (!value || !value.includes('.')) return null;
    const [body, sig] = value.split('.');
    try {
        const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(body));
        if (!ok) return null;
        const state = JSON.parse(new TextDecoder().decode(fromB64url(body)));
        return {
            solved: Array.isArray(state.solved) ? state.solved.filter((n) => Number.isInteger(n) && n >= 1 && n <= PUZZLE_COUNT) : [],
            attempts: Array.isArray(state.attempts) ? state.attempts.filter((t) => Number.isFinite(t)) : [],
        };
    } catch {
        return null;
    }
}

export function readCookie(request, name = COOKIE_NAME) {
    const header = request.headers.get('Cookie') || '';
    for (const part of header.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if (k === name) return v.join('=');
    }
    return null;
}

export function cookieHeader(value, request) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    // Secure only over HTTPS (not on http://localhost, also through the Vite proxy)
    return `${COOKIE_NAME}=${value}; Path=/api/escape; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

// ---- Rate limit: per client (cookie) AND per IP (best effort, per isolate) ---

const ipAttempts = new Map(); // ip -> [timestamps]

/**
 * Returns { limited, retryAfter } and records the attempt when allowed.
 * `ip` = CF-Connecting-IP, or null (local dev / no header): then only the
 * cookie counts (no shared "unknown IP" bucket).
 */
export function rateLimit(state, ip, now = Date.now()) {
    const since = now - RATE_LIMIT.windowMs;
    state.attempts = state.attempts.filter((t) => t > since);
    const ipList = ip ? (ipAttempts.get(ip) || []).filter((t) => t > since) : [];
    const worst = state.attempts.length >= ipList.length ? state.attempts : ipList;
    if (worst.length >= RATE_LIMIT.max) {
        const retryAfter = Math.max(1, Math.ceil((Math.min(...worst) + RATE_LIMIT.windowMs - now) / 1000));
        if (ip) ipAttempts.set(ip, ipList);
        return { limited: true, retryAfter };
    }
    state.attempts.push(now);
    if (ip) {
        ipList.push(now);
        ipAttempts.set(ip, ipList);
    }
    if (ipAttempts.size > 5000) ipAttempts.clear(); // memory guard
    return { limited: false, retryAfter: 0 };
}

export const nextPuzzle = (solved) => {
    for (let i = 1; i <= PUZZLE_COUNT; i++) if (!solved.includes(i)) return i;
    return null;
};

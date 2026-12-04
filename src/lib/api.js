/**
 * Tiny fetch wrapper for the backend (Cloudflare Pages Functions under /api/*).
 *
 *   import { api } from '../../lib/api';
 *   const health = await api.get('/health');                 // GET  /api/health
 *   const res = await api.post('/escape/submit', { code });  // POST /api/escape/submit
 *
 * - Every request gets an `X-Request-Id` header (also returned in the result),
 *   so a failing call can be matched with the server logs (défi "Logs").
 * - Never throws for HTTP errors: returns { ok, status, data, error, requestId }.
 * - Never put secrets here: anything in src/ ends up in the browser bundle.
 *
 * SHARED FILE: tell the team before changing it.
 */
import { logError } from './logger';
import { watch } from '../museumWatch/monitor';

const API_BASE = '/api';

export const newRequestId = () =>
    (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export async function apiFetch(path, { method = 'GET', body, headers = {}, signal } = {}) {
    const requestId = newRequestId();
    const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
    try {
        const res = await watch.fetch(url, {
            method,
            signal,
            headers: {
                'X-Request-Id': requestId,
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...headers,
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        }, { component:'museum-api', timeout:15000 });
        const text = await res.text();
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch { data = text; }

        if (!res.ok) {
            const error = (data && data.error) || `HTTP ${res.status}`;
            logError({ component: 'api', severity: res.status >= 500 ? 'error' : 'warning', message: `${method} ${url} → ${res.status}`, details: { requestId, error } });
            return { ok: false, status: res.status, data, error, requestId };
        }
        return { ok: true, status: res.status, data, error: null, requestId };
    } catch (err) {
        if (err?.name === 'AbortError') return { ok: false, status: 0, data: null, error: 'aborted', requestId };
        logError({ component: 'api', severity: 'error', message: `${method} ${url} failed`, details: { requestId, error: String(err) } });
        return { ok: false, status: 0, data: null, error: String(err), requestId };
    }
}

export const api = {
    get: (path, opts) => apiFetch(path, { ...opts, method: 'GET' }),
    post: (path, body, opts) => apiFetch(path, { ...opts, method: 'POST', body }),
};

export default api;

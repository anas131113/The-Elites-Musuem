/**
 * Client for the Cyber Escape backend (functions/api/escape/submit.js).
 * The server decides if an answer is right; progress lives in a signed cookie.
 */
export async function submitAnswer(puzzle, answer) {
    let res;
    try {
        res = await fetch('/api/escape/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ puzzle, answer }),
        });
    } catch {
        return { error: 'network' };
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON (e.g. vite dev without functions) */ }
    if (res.status === 429) return { error: 'rate', retryAfter: Number(res.headers.get('Retry-After')) || data?.retryAfter || 60 };
    if (res.status === 403) return { error: 'order', ...data };
    const offline = res.status === 404 || res.status === 503 || !data; // 503 = dev proxy without wrangler
    if (!res.ok || !data) return { error: offline ? 'offline' : 'server', status: res.status };
    return data;
}

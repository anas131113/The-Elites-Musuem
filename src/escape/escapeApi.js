/**
 * Client for the Cyber Escape backend (functions/api/escape/).
 * The server decides if an answer is right. Progress lives in a signed run
 * token kept in THIS module's memory only: a page refresh drops it, so the
 * next answer starts a new run from zero (POST /api/escape/start).
 */
let runToken = null;

async function startRun() {
    const res = await fetch('/api/escape/start', { method: 'POST', headers: { Accept: 'application/json' } });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token) throw Object.assign(new Error('start'), { status: res.status });
    runToken = data.token;
}

export async function submitAnswer(puzzle, answer) {
    let res;
    try {
        if (!runToken) await startRun();
        res = await fetch('/api/escape/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Escape-Run': runToken },
            body: JSON.stringify({ puzzle, answer }),
        });
    } catch (err) {
        if (err?.status) return { error: err.status === 404 || err.status === 503 ? 'offline' : 'server', status: err.status };
        return { error: 'network' };
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON (e.g. vite dev without functions) */ }
    if (res.status === 429) return { error: 'rate', retryAfter: Number(res.headers.get('Retry-After')) || data?.retryAfter || 60 };
    if (res.status === 403 && data?.error === 'run') { runToken = null; return { error: 'run' }; }
    if (res.status === 403) return { error: 'order', ...data };
    const offline = res.status === 404 || res.status === 503 || !data; // 503 = dev proxy without wrangler
    if (!res.ok || !data) return { error: offline ? 'offline' : 'server', status: res.status };
    if (data.token) runToken = data.token;
    return data;
}

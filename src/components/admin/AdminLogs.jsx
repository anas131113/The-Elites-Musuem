import { useCallback, useEffect, useRef, useState } from 'react';
import { THEME_2046 } from '../../config/theme2046';

/**
 * /admin/logs: Museum Watch admin view (Logs défi), for the same-origin service
 * in functions/api/watch (Cloudflare D1). The key (WATCH_ADMIN_KEY) is typed by the
 * admin and kept in memory only; it is never in the bundle.
 *
 * - search with filters (component, severity, room, text / request id, time range)
 * - detail: full sanitized trace + every event sharing its request / correlation id
 * - monitoring stats (per minute, per component, top causes, spike alert)
 * - LIVE: Server-Sent Events (/api/live), read with fetch so the key stays in a header
 */
const API = '/api/watch/api';
const P = THEME_2046.palette;
const SEV_COLOR = { critical: '#ff5c6c', error: '#ff9f5c', warning: '#f5c451', info: '#8fa3bf' };
const RANGES = { '15 min': 15, '1 h': 60, '24 h': 1440, '7 j': 10080 };

const box = { background: 'rgba(255,255,255,0.04)', border: `1px solid ${P.line}55`, borderRadius: 8, padding: 12 };
const input = { background: '#0d1426', color: P.ink ?? '#e9f4ff', border: `1px solid ${P.line}88`, borderRadius: 6, padding: '6px 8px', font: 'inherit' };

export default function AdminLogs() {
    const [key, setKey] = useState('');
    const [authed, setAuthed] = useState(false);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState({ component: '', severity: '', room: '', q: '', range: '24 h' });
    const [events, setEvents] = useState([]);
    const [stats, setStats] = useState(null);
    const [detail, setDetail] = useState(null);
    const [live, setLive] = useState(true);
    const [liveState, setLiveState] = useState('off');
    const keyRef = useRef('');

    const call = useCallback(async (path, opts = {}) => {
        const res = await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${keyRef.current}`, ...(opts.headers || {}) } });
        if (res.status === 401) throw new Error('Clé refusée.');
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
        return res;
    }, []);

    const search = useCallback(async () => {
        const p = new URLSearchParams();
        for (const f of ['component', 'severity', 'room', 'q']) if (filters[f]) p.set(f, filters[f]);
        p.set('from', new Date(Date.now() - RANGES[filters.range] * 60000).toISOString());
        try {
            const [ev, st] = await Promise.all([
                call(`/events?${p}`).then((r) => r.json()),
                fetch(`${API}/stats`).then((r) => r.json()),
            ]);
            setEvents(ev.events);
            setStats(st);
            setError('');
        } catch (e) {
            setError(e.message);
        }
    }, [filters, call]);

    const login = async (e) => {
        e.preventDefault();
        keyRef.current = key.trim();
        try {
            await call('/events?limit=1');
            setAuthed(true);
            setError('');
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => { if (authed) search(); }, [authed, search]);

    // Live feed (SSE over fetch): new / updated events are merged into the list
    useEffect(() => {
        if (!authed || !live) { setLiveState('off'); return undefined; }
        let stop = false;
        let controller;
        let cursor = Date.now();
        const run = async () => {
            while (!stop) {
                controller = new AbortController();
                try {
                    const res = await call(`/live?since=${cursor}`, { signal: controller.signal });
                    setLiveState('connecté');
                    const reader = res.body.getReader();
                    const dec = new TextDecoder();
                    let buf = '';
                    for (;;) {
                        const { value, done } = await reader.read();
                        if (done) break;
                        buf += dec.decode(value, { stream: true });
                        let i;
                        while ((i = buf.indexOf('\n\n')) >= 0) {
                            const chunk = buf.slice(0, i);
                            buf = buf.slice(i + 2);
                            const ev = /^event: (\w+)/m.exec(chunk)?.[1];
                            const data = /^data: (.*)$/m.exec(chunk)?.[1];
                            if (!ev || !data) continue;
                            const msg = JSON.parse(data);
                            if (msg.cursor) cursor = msg.cursor;
                            if (ev === 'events') {
                                setEvents((list) => {
                                    const byId = new Map(list.map((x) => [x.id, x]));
                                    for (const x of msg.events) byId.set(x.id, x);
                                    return [...byId.values()].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 200);
                                });
                            }
                            if (ev === 'stats') setStats(msg);
                        }
                    }
                } catch (e) {
                    if (stop) return;
                    setLiveState(`reconnexion… (${e.message})`);
                    await new Promise((r) => setTimeout(r, 2000));
                }
            }
        };
        run();
        return () => { stop = true; controller?.abort(); };
    }, [authed, live, call]);

    const open = async (id) => {
        try { setDetail(await (await call(`/events/${id}`)).json()); } catch (e) { setError(e.message); }
    };

    const page = { minHeight: '100vh', background: P.bg, color: '#e9f4ff', font: '14px system-ui, sans-serif', padding: 20, boxSizing: 'border-box' };

    if (!authed) {
        return (
            <main style={page}>
                <h1 style={{ fontSize: 20 }}>Museum Watch · administration</h1>
                <form onSubmit={login} style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <label htmlFor="watch-key">Clé admin (WATCH_ADMIN_KEY)</label>
                    <input id="watch-key" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} style={input} />
                    <button type="submit" style={input}>Entrer</button>
                </form>
                {error && <p role="alert" style={{ color: SEV_COLOR.critical }}>{error}</p>}
                <p><a href="/" style={{ color: '#8fa3bf' }}>⬅ Retour au musée</a></p>
            </main>
        );
    }

    const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
    const maxMinute = Math.max(1, ...(stats?.perMinute ?? []).map((m) => m.count));

    return (
        <main style={page}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: 20, margin: 0 }}>Museum Watch · administration</h1>
                <span>
                    <label><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Direct</label>
                    {' · '}<span role="status">{liveState}</span>{' · '}
                    <a href="/" style={{ color: '#8fa3bf' }}>⬅ Retour au musée</a>
                </span>
            </header>

            {stats && (
                <section style={{ ...box, marginTop: 12, display: 'grid', gap: 8 }} aria-label="Statistiques">
                    {stats.spike && <p role="alert" style={{ color: SEV_COLOR.critical, margin: 0 }}>⚠ Pic d'erreurs : {stats.last5min} en 5 min (moyenne {stats.baselinePer5min})</p>}
                    <div style={{ display: 'flex', alignItems: 'end', gap: 2, height: 50 }} aria-label="Erreurs par minute (30 min)">
                        {stats.perMinute.map((m) => (
                            <span key={m.minute} title={`${new Date(m.minute).toLocaleTimeString()} : ${m.count}`}
                                style={{ width: 8, height: `${(m.count / maxMinute) * 100}%`, background: '#8fa3bf' }} />
                        ))}
                    </div>
                    <div>Par composant : {stats.byComponent.map((c) => `${c.component} (${c.count})`).join(' · ') || '—'}</div>
                    <div>Causes principales : {stats.topCauses.map((c) => `${c.cause} (${c.count})`).join(' · ') || '—'}</div>
                </section>
            )}

            <form onSubmit={(e) => { e.preventDefault(); search(); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                <input placeholder="composant" value={filters.component} onChange={set('component')} style={input} aria-label="Composant" />
                <select value={filters.severity} onChange={set('severity')} style={input} aria-label="Gravité">
                    <option value="">toutes gravités</option>
                    {Object.keys(SEV_COLOR).map((s) => <option key={s}>{s}</option>)}
                </select>
                <input placeholder="salle (gallery, studio, about, contact, logs)" value={filters.room} onChange={set('room')} style={input} aria-label="Salle" />
                <input placeholder="texte ou request id" value={filters.q} onChange={set('q')} style={input} aria-label="Recherche" />
                <select value={filters.range} onChange={set('range')} style={input} aria-label="Période">
                    {Object.keys(RANGES).map((r) => <option key={r}>{r}</option>)}
                </select>
                <button type="submit" style={input}>Rechercher</button>
            </form>
            {error && <p role="alert" style={{ color: SEV_COLOR.critical }}>{error}</p>}

            <div style={{ display: 'grid', gridTemplateColumns: detail ? 'minmax(0,1fr) minmax(0,1fr)' : '1fr', gap: 12, marginTop: 12 }}>
                <table style={{ ...box, borderCollapse: 'collapse', width: '100%' }}>
                    <thead><tr style={{ textAlign: 'left' }}><th>Heure</th><th>Gravité</th><th>Composant</th><th>Salle</th><th>Erreur · cause probable</th><th>×</th></tr></thead>
                    <tbody>
                        {events.map((ev) => (
                            <tr key={ev.id} onClick={() => open(ev.id)} style={{ cursor: 'pointer', borderTop: `1px solid ${P.line}33` }}>
                                <td>{new Date(ev.timestamp).toLocaleTimeString()}</td>
                                <td style={{ color: SEV_COLOR[ev.severity] }}>{ev.severity}</td>
                                <td>{ev.component}</td>
                                <td>{ev.room}</td>
                                <td>{ev.message}<br /><small style={{ color: '#8fa3bf' }}>{ev.cause}</small></td>
                                <td>{ev.count}</td>
                            </tr>
                        ))}
                        {!events.length && <tr><td colSpan={6}>Aucune erreur sur cette période.</td></tr>}
                    </tbody>
                </table>

                {detail && (
                    <section style={box} aria-label="Détail">
                        <button type="button" onClick={() => setDetail(null)} style={input}>Fermer</button>
                        <h2 style={{ fontSize: 16 }}>{detail.event.message}</h2>
                        <p>Cause probable : <strong>{detail.event.cause}</strong></p>
                        <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', margin: 0 }}>
                            {['type', 'severity', 'source', 'component', 'room', 'status', 'route', 'file', 'line', 'requestId', 'correlationId', 'firstSeen', 'timestamp', 'count', 'version', 'environment', 'userAgent']
                                .filter((k) => detail.event[k] !== null && detail.event[k] !== undefined)
                                .map((k) => [<dt key={`${k}-t`} style={{ color: '#8fa3bf' }}>{k}</dt>, <dd key={k} style={{ margin: 0, wordBreak: 'break-all' }}>{String(detail.event[k])}</dd>])}
                        </dl>
                        <h3 style={{ fontSize: 14 }}>Trace</h3>
                        <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{detail.event.stack || '—'}</pre>
                        <h3 style={{ fontSize: 14 }}>Même requête (navigateur ↔ serveur) : {detail.related.length}</h3>
                        <ul>
                            {detail.related.map((r) => (
                                <li key={r.id}>{new Date(r.timestamp).toLocaleTimeString()} · {r.source} · {r.component} · {r.message}</li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </main>
    );
}

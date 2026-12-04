// GET /api/state: Cyber Escape (their Flask route, same JSON) → functions/_lib/cyber.js
import { DOORS, cyberRoute, readRun, jsonRes, flagOf } from '../_lib/cyber.js';

export const onRequestGet = cyberRoute('cyber-escape/state', async ({ request, env, secret }) => {
    const n = (await readRun(request, secret)).solved;
    const doors = DOORS.map((d, i) => {
        const status = i < n ? 'solved' : i === n ? 'open' : 'locked';
        const item = { title: d.title, status };
        if (status !== 'locked') Object.assign(item, { brief: d.brief, payload: d.payload, links: d.links });
        return item;
    });
    return jsonRes({ solved: n, doors, flag: n >= DOORS.length ? flagOf(env) : null });
});

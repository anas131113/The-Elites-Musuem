// GET /api/hint/:door: Cyber Escape (their Flask route): only for the current door.
import { DOORS, cyberRoute, readRun, jsonRes } from '../../_lib/cyber.js';

export const onRequestGet = cyberRoute('cyber-escape/hint', async ({ request, params, secret }) => {
    const door = /^\d+$/.test(params.door) ? Number(params.door) : NaN;
    if (!Number.isInteger(door)) return new Response('Not Found', { status: 404 }); // Flask <int:door>
    if (door !== (await readRun(request, secret)).solved + 1 || door > DOORS.length) {
        return jsonRes({ error: "Cette porte n'est pas accessible." }, 403);
    }
    return jsonRes({ hint: DOORS[door - 1].hint });
});

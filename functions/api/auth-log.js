// GET /api/auth-log: Cyber Escape door 3 clue (their build_auth_log, same text), after door 2.
import { cyberRoute, readRun, text, lockedPage } from '../_lib/cyber.js';

function buildAuthLog() {
    const lines = [];
    let pid = 1000;
    const add = (t, status, user, ip) => {
        pid += 7;
        lines.push(`Dec  3 ${t} srv sshd[${pid}]: ${status ? 'Accepted' : 'Failed'} password for ${user} from ${ip} port ${40000 + pid} ssh2`);
    };
    add('02:10:11', true, 'alice', '198.51.100.23');
    add('02:31:45', false, 'bob', '198.51.100.8');
    add('02:31:58', true, 'bob', '198.51.100.8');
    add('02:47:20', false, 'root', '192.0.2.77');
    add('02:47:26', false, 'root', '192.0.2.77');
    add('03:02:03', false, 'alice', '198.51.100.23');
    add('03:02:09', true, 'alice', '198.51.100.23');
    for (let s = 0; s < 8; s++) add(`03:14:${String(2 + s * 3).padStart(2, '0')}`, false, 'admin', '203.0.113.42');
    add('03:14:31', true, 'admin', '203.0.113.42');
    add('03:20:55', true, 'bob', '198.51.100.8');
    add('03:41:12', false, 'test', '192.0.2.77');
    return lines.join('\n') + '\n';
}
const AUTH_LOG = buildAuthLog();

export const onRequestGet = cyberRoute('cyber-escape/auth-log', async ({ request, secret }) =>
    ((await readRun(request, secret)).solved >= 2 ? text(AUTH_LOG, 200, 'text/plain; charset=utf-8') : lockedPage()));

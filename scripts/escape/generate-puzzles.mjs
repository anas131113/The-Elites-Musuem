// Cyber Escape: generates the puzzle files served from public/.
//   public/archives-2046/note.txt   puzzle 1 (WEB): reached via /robots.txt
//   public/escape/message.txt       puzzle 2 (CRYPTO): Vigenère + Base64
//   public/escape/access.log        puzzle 3 (FORENSICS): one planted DELETE
// Deterministic (seeded): re-running gives the same files.
// Run: node scripts/escape/generate-puzzles.mjs   then   node scripts/escape/verify-puzzle2.mjs
// Solutions for the jury: docs/escape/SOLUTIONS.md
import { mkdirSync, writeFileSync } from 'node:fs';
import { vigenere } from './vigenere.mjs';

mkdirSync('public/escape', { recursive: true });
mkdirSync('public/archives-2046', { recursive: true });

// ---------------------------------------------------------------- Puzzle 1
const NOTE = `ARCHIVES 2046 · ACCÈS INTERNE
================================

Note laissée sur le serveur du musée, 02:58.

Le musée croit que ses robots gardent les portes fermées.
Ils ne font qu'indiquer où regarder.

L'opération avance comme prévu. Cette nuit, une invention
disparaîtra des archives et personne ne s'en souviendra.
Le message pour l'équipe part sur le canal habituel,
chiffré avec mon nom de code. Vous le connaissez.

Effacez vos traces. Pas de copie, pas de retour.

— CHRONOS, pour Les Effaceurs
`;
writeFileSync('public/archives-2046/note.txt', NOTE);

// ---------------------------------------------------------------- Puzzle 2
const KEY = 'CHRONOS';
const PLAINTEXT = "MISSION ACCOMPLIE. L'INVENTION INV-2039 A ETE EFFACEE DES ARCHIVES DU MUSEE. PERSONNE NE S'EN SOUVIENDRA. DETRUISEZ CE MESSAGE APRES LECTURE !";
const cipher = vigenere(PLAINTEXT, KEY, +1);
const b64 = Buffer.from(cipher, 'utf8').toString('base64');
if (!b64.endsWith('=')) throw new Error('Base64 must end with "=" (hint): change the plaintext length');
writeFileSync('public/escape/message.txt', b64 + '\n');

// ---------------------------------------------------------------- Puzzle 3
let seed = 2039;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const ATTACKER = '185.23.44.12';
const IPS = [
    '82.64.117.20', '90.12.204.88', '176.143.9.51', '78.193.45.102', '92.184.105.7',
    '109.24.212.33', '86.247.18.140', '37.165.88.211', '2.13.150.96', '88.170.61.4',
    '193.51.24.18', '81.249.3.77', '164.132.161.80', '51.38.201.15', '46.218.97.130',
    '77.136.40.222', '185.23.44.17', '185.32.44.12', '91.160.12.243', '62.35.177.9',
];
const AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
];
const REQS = [
    ['GET', '/', 200, 2310], ['GET', '/gallery', 200, 2310], ['GET', '/studio', 200, 2310],
    ['GET', '/about', 200, 2310], ['GET', '/contact', 200, 2310], ['GET', '/assets/index-Dk3f9a1c.js', 200, 812044],
    ['GET', '/assets/index-B7q2xL0e.css', 200, 48211], ['GET', '/textures/corridor/wall_texture.webp', 200, 154882],
    ['GET', '/fonts/CabinSketch-Bold.ttf', 200, 92816], ['GET', '/favicon.ico', 200, 4286],
    ['GET', '/api/health', 200, 11], ['POST', '/api/votes', 501, 64], ['GET', '/llms.txt', 200, 3120],
    ['GET', '/admin/logs', 200, 2310], ['GET', '/wp-login.php', 404, 0], ['GET', '/.env', 404, 0],
    ['GET', '/api/archives/INV-2006', 200, 912], ['GET', '/api/archives/INV-2024', 200, 1048],
];

const pad = (n) => String(n).padStart(2, '0');
const stamp = (h, m, s) => `[05/Dec/2026:${pad(h)}:${pad(m)}:${pad(s)} +0100]`;
const line = (ip, h, m, s, method, path, status, bytes, ref, ua) =>
    `${ip} - - ${stamp(h, m, s)} "${method} ${path} HTTP/1.1" ${status} ${bytes} "${ref}" "${ua}"`;

const entries = [];
for (let i = 0; i < 192; i++) {
    const t = Math.floor(rnd() * 6 * 3600); // 00:00 → 06:00
    const [method, path, status, bytes] = pick(REQS);
    entries.push({ t, text: (h, m, s) => line(pick(IPS), h, m, s, method, path, status, bytes, rnd() < 0.5 ? '-' : 'https://museum.example/', pick(AGENTS)) });
}
// The attacker: reconnaissance first (never at 03:17), then the single DELETE
const recon = [
    [2 * 3600 + 51 * 60 + 8, 'GET', '/robots.txt', 200, 412],
    [2 * 3600 + 52 * 60 + 40, 'GET', '/archives-2046/', 403, 0],
    [2 * 3600 + 58 * 60 + 3, 'PUT', '/archives-2046/note.txt', 201, 0],
    [3 * 3600 + 6 * 60 + 55, 'GET', '/api/archives/INV-2039', 200, 1187],
    [3 * 3600 + 12 * 60 + 31, 'POST', '/api/login', 200, 96],
];
recon.forEach(([t, method, path, status, bytes]) =>
    entries.push({ t, text: (h, m, s) => line(ATTACKER, h, m, s, method, path, status, bytes, '-', 'curl/8.4.0') }));
entries.push({ t: 3 * 3600 + 17 * 60 + 42, text: (h, m, s) => line(ATTACKER, h, m, s, 'DELETE', '/api/archives/INV-2039', 204, 0, '-', 'curl/8.4.0') });

entries.sort((a, b) => a.t - b.t);
const log = entries.map(({ t, text }) => text(Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60)).join('\n') + '\n';

// Guarantees for the puzzle
const lines = log.trim().split('\n');
const deletes = lines.filter((l) => l.includes('"DELETE '));
const attackerAt0317 = lines.filter((l) => l.startsWith(ATTACKER + ' ') && l.includes(':03:17:'));
if (deletes.length !== 1 || attackerAt0317.length !== 1 || !deletes[0].startsWith(ATTACKER + ' ')) {
    throw new Error('access.log constraints violated');
}
writeFileSync('public/escape/access.log', log);

console.log(`note.txt, message.txt (${b64.length} chars), access.log (${lines.length} lines, 1 DELETE) written`);

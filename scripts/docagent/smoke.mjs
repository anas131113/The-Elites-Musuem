// DocAgent end-to-end smoke test (run while `npm run dev:full` is up):
//   node scripts/docagent/smoke.mjs [baseUrl]      (default http://localhost:5173)
// Prints the mode (IA / local), each agent's source and the privacy report.
// With GROQ_API_KEY set in .dev.vars, every agent should say "ai".
const base = process.argv[2] || 'http://localhost:5173';
const SAMPLE =
    "En 2051, le premier filtre a eau solaire a été invanté pour les villages du desert. " +
    "Grace a lui, des milliers de familles on eu accès a l'eau potable. " +
    'Le projet, commencé en 2053, a été financer par trente pays. ' +
    'Le filtre pèse 3 kg, mais la fiche technique indique 12 kg. ' +
    'Contact : Jeanne Martin, jeanne.martin@exemple.fr, 06 12 34 56 78.';

const status = await fetch(`${base}/api/docagent/status`).then((r) => r.json()).catch(() => null);
if (!status) { console.error('Server unreachable: is `npm run dev:full` running?'); process.exit(1); }
console.log(`status : ai=${status.ai} (${status.provider} ${status.model})`);

const t0 = Date.now();
const res = await fetch(`${base}/api/docagent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify({ text: SAMPLE }),
});
if (!res.ok) { console.error(`HTTP ${res.status}: ${await res.text()}`); process.exit(1); }
const reader = res.body.getReader();
const dec = new TextDecoder();
let buf = '';
let result = null;
for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
        const e = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1);
        const s = ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
        if (e.type === 'done') console.log(`${s}s  ${e.agent.padEnd(13)} ${e.output.source.padEnd(6)} ${e.output.summary}`);
        if (e.type === 'error') console.log(`${s}s  ERROR ${e.message}`);
        if (e.type === 'result') result = e.result;
    }
}
if (result) {
    console.log(`mode   : ${result.mode.ai ? `IA (${result.mode.aiAgents}/5 agents)` : 'local (rules, no AI)'}`);
    console.log(`privacy: ${JSON.stringify(result.privacy)}`);
    console.log(`title  : ${result.title}`);
}

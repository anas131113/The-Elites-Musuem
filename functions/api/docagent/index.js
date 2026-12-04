// POST /api/docagent  { text }  →  application/x-ndjson stream
// The teammate's protocol (apps/docagent/src/rooms/docagent/agents/schemas.js):
//   {"type":"start","agent":"analyste","index":0}
//   {"type":"done","agent":"analyste","index":0,"output":{…}}   … ×5 agents
//   {"type":"result","result":{…}}      or     {"type":"error","message":"…"}
// - personal data removed server-side BEFORE the AI sees the text (_lib/privacy.js)
// - the text is never stored or logged; the AI key stays here (env GROQ_API_KEY)
// - 5 analyses / minute per IP; 20 s per AI call; errors → shared logger
import { getRequestId, json, jsonError, readJson } from '../../_lib/http.js';
import { logError, logWarn, errorDetails } from '../../_lib/logger.js';
import { llmConfig } from '../../_lib/llm.js';
import { redactPersonalData } from '../../_lib/privacy.js';
import { runPipeline, MIN_CHARS, MAX_CHARS } from '../../_lib/docagent.js';
import { buildResult } from '../../../apps/docagent/src/rooms/docagent/agents/agentClient.js';

import { reportMuseumFailure } from '../_middleware.js';

const COMPONENT = 'docagent';
const RATE = { max: 5, windowMs: 60_000 };
const hits = new Map(); // ip -> timestamps (best effort, per isolate)

function rateLimited(ip, now = Date.now()) {
    if (!ip) return 0;
    const list = (hits.get(ip) || []).filter((t) => t > now - RATE.windowMs);
    if (list.length >= RATE.max) {
        hits.set(ip, list);
        return Math.max(1, Math.ceil((list[0] + RATE.windowMs - now) / 1000));
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return 0;
}

export async function onRequestPost(context) {
    const { request, env } = context;
    const requestId = getRequestId(request);
    const body = await readJson(request);
    const text = typeof body?.text === 'string' ? body.text : '';
    const n = text.trim().length;
    if (n < MIN_CHARS || n > MAX_CHARS) {
        logWarn({ component: COMPONENT, requestId, message: 'invalid text length', details: { length: n } });
        return jsonError(400, `Le texte doit faire entre ${MIN_CHARS} et ${MAX_CHARS} caractères.`, requestId);
    }
    const retryAfter = rateLimited(request.headers.get('CF-Connecting-IP'));
    if (retryAfter) {
        logWarn({ component: COMPONENT, requestId, message: 'rate limited' });
        return json({ ok: false, error: 'rate_limited', retryAfter, requestId }, { status: 429, requestId, headers: { 'Retry-After': String(retryAfter) } });
    }

    const ai = llmConfig(env);
    const privacy = redactPersonalData(text);
    const enc = new TextEncoder();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const emit = (event) => writer.write(enc.encode(`${JSON.stringify(event)}\n`));

    (async () => {
        try {
            const { outputs, aiUsed, aiFailures } = await runPipeline({
                text,
                redacted: privacy.text,
                env,
                ai,
                emit: (event) => {
                    // the privacy report rides on the first agent's output (extra field)
                    if (event.type === 'done' && event.agent === 'analyste') event.output.privacy = privacy.removed;
                    return emit(event);
                },
                log: (d) => logError({ component: COMPONENT, requestId, message: `AI call failed (${d.kind})`, details: d }),
            });
            if (ai.enabled && aiFailures.length) {
                reportMuseumFailure(context, requestId, undefined, 'upstream');
                logWarn({ component: COMPONENT, requestId, message: 'some agents fell back to local rules', details: { aiUsed, failures: aiFailures.length } });
            }
            const result = buildResult(outputs);
            await emit({
                type: 'result',
                result: { ...result, mode: { ai: ai.enabled && aiUsed > 0, aiAgents: aiUsed, provider: ai.provider, model: ai.model }, privacy: privacy.removed },
            });
        } catch (err) {
            logError({ component: COMPONENT, requestId, message: 'pipeline crashed', details: errorDetails(err) });
            reportMuseumFailure(context, requestId, undefined, 'stream');
            await emit({ type: 'error', message: 'Les agents ont rencontré une erreur. Réessayez dans un instant.' }).catch(() => {});
        } finally {
            await writer.close().catch(() => {});
        }
    })();

    return new Response(readable, {
        headers: {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Request-Id': requestId,
        },
    });
}

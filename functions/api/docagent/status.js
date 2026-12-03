// GET /api/docagent/status → { ok, ai, provider, model }
// ai is true only when the server has an AI key. The key itself is never returned.
import { getRequestId, json } from '../../_lib/http.js';
import { llmConfig } from '../../_lib/llm.js';

export const onRequestGet = ({ request, env }) => {
    const requestId = getRequestId(request);
    const { enabled, provider, model } = llmConfig(env);
    return json({ ok: true, ai: enabled, provider, model, requestId }, { requestId });
};

/**
 * LLM provider: the ONLY file that knows which AI service DocAgent uses.
 * Today: Groq, through its OpenAI-compatible chat API. To switch provider,
 * change PROVIDER (and the env var names) here; nothing else calls the API.
 *
 * The key is read from env (Cloudflare secret / .dev.vars), never sent to the
 * browser, never logged.
 */
const PROVIDER = {
    name: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    keyVar: 'GROQ_API_KEY',
    modelVar: 'GROQ_MODEL',
    defaultModel: 'openai/gpt-oss-120b', // llama-3.3-70b-versatile was retired by Groq
};

export class LlmError extends Error {
    /** kind: auth | model | rate | timeout | http | json | network */
    constructor(kind, message, status) {
        super(message);
        this.name = 'LlmError';
        this.kind = kind;
        this.status = status;
    }
}

/** What the status endpoint and the UI may know (no key!). */
export function llmConfig(env) {
    const key = env?.[PROVIDER.keyVar];
    return {
        enabled: typeof key === 'string' && key.trim().length > 0,
        provider: PROVIDER.name,
        model: (env?.[PROVIDER.modelVar] || '').trim() || PROVIDER.defaultModel,
    };
}

/**
 * One chat call that must answer a JSON object.
 * @returns {Promise<object>} the parsed JSON
 */
export async function chatJson(env, { system, user, timeoutMs = 20000, maxTokens = 1200 }) {
    const { model } = llmConfig(env);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res;
    try {
        res = await fetch(PROVIDER.url, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${env[PROVIDER.keyVar].trim()}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model,
                temperature: 0.2,
                max_tokens: maxTokens,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: user },
                ],
            }),
            signal: ctrl.signal,
        });
    } catch (err) {
        if (ctrl.signal.aborted) throw new LlmError('timeout', `no answer after ${timeoutMs} ms`);
        throw new LlmError('network', err?.message || 'network error');
    } finally {
        clearTimeout(timer);
    }
    if (res.status === 401 || res.status === 403) throw new LlmError('auth', 'API key rejected', res.status);
    if (res.status === 429) throw new LlmError('rate', 'provider rate limit', res.status);
    if (res.status === 404) throw new LlmError('model', `model "${model}" not available (set GROQ_MODEL)`, res.status);
    if (!res.ok) throw new LlmError('http', `provider answered ${res.status}`, res.status);
    let content;
    try {
        const data = await res.json();
        content = data?.choices?.[0]?.message?.content;
        return JSON.parse(content);
    } catch {
        throw new LlmError('json', 'answer is not valid JSON');
    }
}

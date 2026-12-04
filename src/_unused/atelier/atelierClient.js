/**
 * The Atelier's agent client: same interface as the teammate's clients
 * (client.run(text, { onStep, signal })), so her useAnalysis drives it.
 *
 *  - Mode IA: her createHttpClient('/api/docagent') when /api/docagent/status
 *    says the server has an AI key.
 *  - Mode local: her createMockClient (rules in the browser, no AI, the text
 *    never leaves the page) when there is no key, the server is down, rate
 *    limited or too slow. If the server fails half-way, the remaining agents
 *    run locally, so the visitor always gets a result.
 * The mode is reported through onMode(): never present local results as AI.
 */
import { createHttpClient, createMockClient, buildResult, isAbortError } from '../rooms/docagent/agents/agentClient.js';
import { AGENTS } from '../rooms/docagent/agents/agentDefs.js';
import { MOCK_AGENTS } from '../rooms/docagent/agents/mockAgents.js';
import { suggestionsFromOutput } from '../rooms/docagent/agents/suggestions.js';

const ENDPOINT = '/api/docagent';

export async function fetchDocAgentStatus() {
    try {
        const res = await fetch(`${ENDPOINT}/status`, { headers: { Accept: 'application/json' } });
        if (!res.ok) return { ai: false, reason: 'server' };
        const data = await res.json();
        return { ai: !!data.ai, provider: data.provider, model: data.model, reason: data.ai ? null : 'nokey' };
    } catch {
        return { ai: false, reason: 'server' };
    }
}

/** @param {{ onMode?: (mode: object) => void, onPrivacy?: (removed: object) => void }} o */
export function createAtelierClient({ onMode, onPrivacy } = {}) {
    const http = createHttpClient(ENDPOINT, { timeoutMs: 120000 }); // 5 agents × up to 20 s
    const local = createMockClient({ latencyMs: [350, 750] });
    return {
        kind: 'atelier',
        async run(text, { onStep, signal } = {}) {
            onPrivacy?.(null); // new analysis: forget the previous report
            const status = await fetchDocAgentStatus();
            if (!status.ai) {
                onMode?.({ kind: 'local', reason: status.reason });
                return local.run(text, { onStep, signal });
            }
            onMode?.({ kind: 'ai', provider: status.provider, model: status.model, pending: true });
            const started = new Set();
            const outputs = {};
            try {
                const result = await http.run(text, {
                    signal,
                    onStep: (e) => {
                        if (e.type === 'start') started.add(e.agent);
                        if (e.type === 'done') {
                            outputs[e.agent] = e.output;
                            if (e.output?.privacy) onPrivacy?.(e.output.privacy);
                        }
                        onStep?.(e);
                    },
                });
                const aiAgents = Object.values(result.agents ?? {}).filter((o) => o?.source === 'ai').length;
                onMode?.(aiAgents === AGENTS.length
                    ? { kind: 'ai', provider: status.provider, model: status.model }
                    : aiAgents === 0
                        ? { kind: 'local', reason: 'ai-failed' }
                        : { kind: 'mixed', aiAgents, total: AGENTS.length, provider: status.provider, model: status.model });
                return result;
            } catch (err) {
                if (isAbortError(err)) throw err;
                // Server down / timeout / rate limit: finish with local rules (in the browser).
                onMode?.({ kind: Object.keys(outputs).length ? 'mixed' : 'local', reason: 'server', message: err?.message });
                for (const [index, agent] of AGENTS.entries()) {
                    if (outputs[agent.id]) continue;
                    if (!started.has(agent.id)) onStep?.({ type: 'start', agent: agent.id, index });
                    const raw = MOCK_AGENTS[agent.id](text, outputs);
                    const output = { ...raw, source: 'local', suggestions: suggestionsFromOutput(agent.id, raw, text) };
                    outputs[agent.id] = output;
                    onStep?.({ type: 'done', agent: agent.id, index, output });
                }
                return buildResult(outputs);
            }
        },
    };
}

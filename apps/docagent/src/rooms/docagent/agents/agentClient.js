// Agent clients. Both expose the same interface:
//
//   client.run(text, { onStep, signal }) → Promise<DocAgentResult>
//
//   onStep(event)  called for every {type:'start'|'done', agent, index, output?}
//   signal         AbortSignal; aborting rejects with an AbortError
//
// Failures reject with an AgentClientError whose message is shown to the
// visitor as is (French, no technical jargon).
// The protocol and the JSON of each agent are documented in schemas.js.

import { AGENTS, AGENT_BY_ID } from './agentDefs.js';
import { MOCK_AGENTS } from './mockAgents.js';
import { validateEvent } from './schemas.js';
import { suggestionsFromOutput } from './suggestions.js';

export class AgentClientError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'AgentClientError';
  }
}

const abortError = () => new DOMException('Restauration annulée.', 'AbortError');

export const isAbortError = (err) => err?.name === 'AbortError';

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(id);
      reject(abortError());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Builds the final payload from the five agent outputs. */
export function buildResult(outputs) {
  const r = outputs.redacteur;
  return {
    restoredText: r.text,
    title: r.title,
    abstract: r.abstract,
    notes: r.notes,
    agents: outputs,
  };
}

/**
 * Local client: runs the rule-based French agents with a simulated latency.
 * @param {object} [o]
 * @param {[number, number]} [o.latencyMs]  random latency per agent
 * @param {string|null} [o.failAt]          agent id that fails (tests the error path)
 */
export function createMockClient({ latencyMs = [300, 800], failAt = null } = {}) {
  return {
    kind: 'mock',
    async run(text, { onStep, signal } = {}) {
      // Every agent reads the SUBMITTED text: their suggestions all share its
      // offsets, so the visitor can accept or refuse each one independently.
      const outputs = {};
      for (const [index, agent] of AGENTS.entries()) {
        if (signal?.aborted) throw abortError();
        onStep?.({ type: 'start', agent: agent.id, index });
        await sleep(latencyMs[0] + Math.random() * (latencyMs[1] - latencyMs[0]), signal);
        if (failAt === agent.id) {
          throw new AgentClientError(`L’agent ${agent.name} ne répond pas (panne simulée).`);
        }
        const raw = MOCK_AGENTS[agent.id](text, outputs);
        const output = { ...raw, suggestions: suggestionsFromOutput(agent.id, raw, text) };
        outputs[agent.id] = output;
        onStep?.({ type: 'done', agent: agent.id, index, output });
      }
      return buildResult(outputs);
    },
  };
}

/**
 * Backend client: POST {text}, reads newline-delimited JSON events as they
 * stream in (see schemas.js).
 * @param {string} endpoint
 * @param {object} [o]
 * @param {Record<string, string>} [o.headers]
 * @param {number} [o.timeoutMs=60000]
 */
export function createHttpClient(endpoint, { headers = {}, timeoutMs = 60000 } = {}) {
  return {
    kind: 'http',
    async run(text, { onStep, signal } = {}) {
      if (signal?.aborted) throw abortError();
      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        ctrl.abort();
      }, timeoutMs);

      const networkError = (err) => {
        if (signal?.aborted) return abortError();
        if (timedOut) return new AgentClientError('Les agents mettent trop de temps à répondre.', { cause: err });
        if (err instanceof AgentClientError) return err;
        return new AgentClientError('Impossible de joindre le serveur des agents.', { cause: err });
      };

      try {
        let res;
        try {
          res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson', ...headers },
            body: JSON.stringify({ text }),
            signal: ctrl.signal,
          });
        } catch (err) {
          throw networkError(err);
        }
        if (!res.ok) throw new AgentClientError(`Le serveur des agents a répondu par une erreur (${res.status}).`);
        if (!res.body) throw new AgentClientError('Le serveur des agents n’a rien renvoyé.');

        let result = null;
        const handleLine = (raw) => {
          const line = raw.trim();
          if (!line) return;
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            throw new AgentClientError('Réponse illisible du serveur des agents.');
          }
          const problem = validateEvent(event);
          if (problem) throw new AgentClientError(`Réponse invalide du serveur des agents (${problem}).`);
          if (event.type === 'error') throw new AgentClientError(event.message || 'Les agents ont signalé une erreur.');
          if (event.type === 'result') result = event.result;
          else onStep?.({ ...event, index: event.index ?? AGENTS.indexOf(AGENT_BY_ID[event.agent]) });
        };

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          let chunk;
          try {
            chunk = await reader.read();
          } catch (err) {
            throw networkError(err);
          }
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          let nl;
          while ((nl = buffer.indexOf('\n')) >= 0) {
            handleLine(buffer.slice(0, nl));
            buffer = buffer.slice(nl + 1);
          }
        }
        handleLine(buffer + decoder.decode());
        if (!result) throw new AgentClientError('Réponse incomplète : le résultat final n’est pas arrivé.');
        return result;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        ctrl.abort(); // releases the stream if we stopped reading early
      }
    },
  };
}

// Runs one analysis while the document is in ANALYZING:
// client.run (streamed events) → pacer (readable pace) → reducer.
// Each finished agent adds its suggestions to the text right away.
// Leaving ANALYZING or unmounting aborts the request and clears every timer.

import { useEffect, useRef } from 'react';
import { PHASE } from '../state/roomMachine.js';
import { AGENT_BY_ID } from './agentDefs.js';
import { createPacer } from './pacer.js';
import { suggestionsFromOutput } from './suggestions.js';
import { AgentClientError, isAbortError } from './agentClient.js';

const GENERIC_ERROR = 'DocAgent n’a pas pu analyser le texte. Réessayez dans un instant.';
const PACE = { initialMs: 500, minActiveMs: 1000, afterDoneMs: 450 };
const REDUCED_PACE = { initialMs: 0, minActiveMs: 500, afterDoneMs: 200 };

export function useAnalysis({ phase, submitted, client, reducedMotion, dispatch }) {
  const latest = useRef({});
  latest.current = { submitted, client, reducedMotion, dispatch };

  useEffect(() => {
    if (phase !== PHASE.ANALYZING) return undefined;
    const { client: agentClient, reducedMotion: reduced, dispatch: send, submitted: text } = latest.current;
    const pace = reduced ? REDUCED_PACE : PACE;
    const controller = new AbortController();
    let alive = true;

    const fail = (message) => {
      if (!alive) return;
      alive = false;
      pacer.cancel();
      controller.abort();
      send({ type: 'ANALYSIS_ERROR', message });
    };

    const pacer = createPacer({
      initialDelayMs: pace.initialMs,
      minActiveMs: pace.minActiveMs,
      onStart: (e) => send({ type: 'AGENT_STEP', step: { type: 'start', agent: e.agent, index: e.index } }),
      onDone: (e) => {
        send({
          type: 'AGENT_STEP',
          step: { type: 'done', agent: e.agent, index: e.index, output: e.output },
          suggestions: suggestionsFromOutput(e.agent, e.output, text),
        });
        return pace.afterDoneMs;
      },
      onComplete: (result) => {
        alive = false;
        send({ type: 'ANALYSIS_DONE', result });
      },
    });

    agentClient
      .run(text, {
        signal: controller.signal,
        onStep: (event) => {
          if (alive && AGENT_BY_ID[event.agent]) pacer.push(event);
        },
      })
      .then((result) => {
        if (alive) pacer.finish(result);
      })
      .catch((err) => {
        if (!alive || isAbortError(err)) return;
        if (!(err instanceof AgentClientError)) console.error('[DocAgent]', err);
        fail(err instanceof AgentClientError ? `${err.message} Réessayez ou modifiez le texte.` : GENERIC_ERROR);
      });

    return () => {
      alive = false;
      controller.abort();
      pacer.cancel();
    };
  }, [phase]);
}

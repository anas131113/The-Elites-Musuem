// Runs one analysis while the document is in ANALYZING:
// client.run (streamed events) → pacer (readable pace) → reducer + animation.
//
// For each agent: the camera goes to its station (onAgent), the 3D sheet
// plays its effect on the submitted text (returned `stage`), and its
// suggestions are added to the document. Leaving ANALYZING or unmounting
// aborts the request and clears every timer.

import { useEffect, useRef, useState } from 'react';
import { PHASE } from '../state/roomMachine.js';
import { AGENT_TIMINGS, TIMINGS } from '../constants.js';
import { AGENT_BY_ID } from './agentDefs.js';
import { createPacer } from './pacer.js';
import { planEffect } from './effects.js';
import { buildBoxes } from './demo.js';
import { suggestionsFromOutput } from './suggestions.js';
import { AgentClientError, isAbortError } from './agentClient.js';

const GENERIC_ERROR = 'DocAgent n’a pas pu analyser le texte. Réessayez dans un instant.';

/** @returns {object|null} the sheet stage to show while analysing */
export function useAnalysis({ phase, submitted, client, reducedMotion, dispatch, onAgent }) {
  const [stage, setStage] = useState(null);
  const latest = useRef({});
  latest.current = { submitted, client, reducedMotion, dispatch, onAgent };

  useEffect(() => {
    if (phase !== PHASE.ANALYZING) return undefined;
    const { client: agentClient, reducedMotion: reduced, dispatch: send, submitted: text } = latest.current;
    const controller = new AbortController();
    const outputs = {};
    let alive = true;

    const fail = (message) => {
      if (!alive) return;
      alive = false;
      pacer.cancel();
      controller.abort();
      send({ type: 'ANALYSIS_ERROR', message });
    };

    const pacer = createPacer({
      // The text is absorbed by the orb and comes out before the first station.
      initialDelayMs: reduced ? 300 : (TIMINGS.absorb + AGENT_TIMINGS.emerge) * 1000,
      minActiveMs: (reduced ? AGENT_TIMINGS.reducedMinActive : AGENT_TIMINGS.minActive) * 1000,
      onStart: (e) => {
        latest.current.onAgent?.(e.agent);
        setStage({ text, marks: null, reborn: null });
        send({ type: 'AGENT_STEP', step: { type: 'start', agent: e.agent, index: e.index } });
      },
      onDone: (e) => {
        outputs[e.agent] = e.output;
        send({
          type: 'AGENT_STEP',
          step: { type: 'done', agent: e.agent, index: e.index, output: e.output },
          suggestions: suggestionsFromOutput(e.agent, e.output, text),
        });
        // Each station shows its own work on the submitted text.
        const plan = planEffect(e.agent, e.output, text);
        const boxes = e.agent === 'organisateur' ? buildBoxes(outputs) : null;
        if (reduced) {
          const last = plan.steps[plan.steps.length - 1]?.stage;
          setStage({ text: last?.text ?? text, marks: last?.marks ?? null, reborn: null, boxes });
          return AGENT_TIMINGS.reducedEffect * 1000 + 500;
        }
        for (const s of plan.steps) pacer.schedule(() => setStage({ ...s.stage, boxes }), s.atMs);
        return plan.durationMs + 300;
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
      setStage(null);
    };
  }, [phase]);

  return phase === PHASE.ANALYZING ? stage : null;
}

// The five restoration agents, in execution order.

export const AGENTS = Object.freeze([
  { id: 'analyste', name: 'Analyste', color: '#9ad8ff', role: 'Repère les dates, les personnes et les manques.' },
  { id: 'correcteur', name: 'Correcteur', color: '#ffe36e', role: 'Corrige l’orthographe et la grammaire.' },
  { id: 'verificateur', name: 'Vérificateur', color: '#ff5d5d', role: 'Détecte et résout les contradictions.' },
  { id: 'organisateur', name: 'Organisateur', color: '#72e6a6', role: 'Structure le récit et propose un titre.' },
  { id: 'redacteur', name: 'Rédacteur', color: '#cdbcff', role: 'Rédige la version finale.' },
]);

export const AGENT_IDS = AGENTS.map((a) => a.id);
export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a]));

export const AGENT_STATUS = Object.freeze({ PENDING: 'pending', ACTIVE: 'active', DONE: 'done' });

/**
 * Folds the step events received so far into one entry per agent.
 * @param {Array<{type: 'start'|'done', agent: string, output?: object}>} steps
 */
export function deriveAgentStates(steps) {
  const byId = {};
  for (const step of steps) {
    if (!AGENT_BY_ID[step.agent]) continue;
    byId[step.agent] =
      step.type === 'done'
        ? { status: AGENT_STATUS.DONE, output: step.output ?? null }
        : { status: AGENT_STATUS.ACTIVE, output: null };
  }
  return AGENTS.map((a) => ({
    ...a,
    status: byId[a.id]?.status ?? AGENT_STATUS.PENDING,
    output: byId[a.id]?.output ?? null,
    summary: byId[a.id]?.output?.summary ?? '',
  }));
}

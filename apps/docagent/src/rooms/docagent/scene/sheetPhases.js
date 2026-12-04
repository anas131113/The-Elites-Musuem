// Phases of the 3D sheet animation (particles, paper, orb). The document
// itself is DOM (ui/DocumentPanel.jsx); the sheet only plays the station
// demos and, while analysing, its own absorb → emerge → recompose cycle.
export const PHASE = Object.freeze({
  IDLE: 'idle',
  ABSORBING: 'absorbing',
  RESTORING: 'restoring',
  RECOMPOSING: 'recomposing',
  CRYSTALLIZING: 'crystallizing',
  RESULT: 'result',
});

export const RUN_PHASES = new Set([PHASE.ABSORBING, PHASE.RESTORING, PHASE.RECOMPOSING, PHASE.CRYSTALLIZING]);

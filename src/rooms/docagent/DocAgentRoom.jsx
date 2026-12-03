import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PHASE, createInitialState, roomReducer } from './state/roomMachine.js';
import { PHASE as SHEET } from './scene/sheetPhases.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useQualityTier } from './hooks/useQualityTier.js';
import { RoomEnvironment } from './scene/RoomEnvironment.jsx';
import { Hall } from './scene/Hall.jsx';
import { Orb } from './scene/Orb.jsx';
import { TextParticles } from './scene/TextParticles.jsx';
import { SortBoxes } from './scene/SortBoxes.jsx';
import { Paper } from './scene/Paper.jsx';
import { CameraRig } from './scene/CameraRig.jsx';
import { PanelPortal } from './ui/PanelPortal.jsx';
import { Overlay } from './ui/Overlay.jsx';
import { TEXT_LAYOUT, TIMINGS } from './constants.js';
import { STATION_BY_ID, viewFor } from './layout.js';
import { createHttpClient, createMockClient } from './agents/agentClient.js';
import { AGENT_BY_ID, AGENT_STATUS, deriveAgentStates } from './agents/agentDefs.js';
import { useAnalysis } from './agents/useAnalysis.js';
import { doneHeadline, workingHeadline } from './agents/headlines.js';
import { buildFinalText, countLabel } from './agents/suggestions.js';

const DEFAULT_BOX = { left: -1.3, right: 1.3, top: TEXT_LAYOUT.top, bottom: -0.4, lineHeight: 0.13, lines: 6 };
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

/** The 3D sheet glides from station to station (interruptible). */
function SheetRig({ view, visible, reducedMotion, children }) {
  const ref = useRef(null);
  const ready = useRef(false);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    g.visible = visible;
    const anchor = viewFor(view).sheet;
    target.fromArray(anchor.position);
    _q.setFromAxisAngle(_up, anchor.rotationY);
    if (!ready.current || reducedMotion) {
      g.position.copy(target);
      g.quaternion.copy(_q);
      ready.current = true;
      return;
    }
    const k = 1 - Math.exp(-TIMINGS.cameraLambda * 1.15 * Math.min(delta, 0.1));
    g.position.lerp(target, k);
    g.quaternion.slerp(_q, k);
  });
  return <group ref={ref}>{children}</group>;
}

/** Sheet animation phase for each step of the journey. */
function useSheetPhase(phase) {
  const [sheet, setSheet] = useState(SHEET.IDLE);
  useEffect(() => {
    if (phase === PHASE.ANALYZING) setSheet(SHEET.ABSORBING);
    else if (phase === PHASE.FINISHING) setSheet(SHEET.RECOMPOSING);
    else setSheet(SHEET.IDLE);
  }, [phase]);
  return [sheet, setSheet];
}

/**
 * DocAgent room — « DocAgent remet vos textes au propre. »
 * One journey: 1. your text → 2. analysis (the text visits the five agent
 * stations) → 3. corrections to accept or refuse → 4. download, start again.
 * Must be rendered inside an R3F <Canvas>; it drives the camera while `active`.
 *
 * @param {object} props
 * @param {[number, number, number]} [props.position]  where the corridor places the room
 * @param {[number, number, number]} [props.rotation]
 * @param {boolean} [props.active=true]       false: the room leaves the camera alone
 * @param {boolean} [props.showPanel=true]    mount the DOM overlay
 * @param {boolean} [props.captureKeys=true]  reserved for the corridor (no global shortcut today)
 * @param {() => void} [props.onExit]         « Quitter la salle » (hidden when absent)
 * @param {string} [props.initialText]        document loaded on arrival (default: none, the visitor chooses import or writing)
 * @param {string} [props.apiUrl]             streaming backend; the local mock when absent
 * @param {{run: Function}} [props.agentClient]  custom client (overrides apiUrl)
 */
export default function DocAgentRoom({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  active = true,
  showPanel = true,
  onExit,
  initialText = '',
  apiUrl,
  agentClient,
}) {
  const [state, dispatch] = useReducer(roomReducer, initialText, createInitialState);
  const { phase } = state;
  const reducedMotion = useReducedMotion();
  const quality = useQualityTier();
  const roomRef = useRef(null);
  const orbRef = useRef(null);
  const boxRef = useRef(null);
  if (!boxRef.current) boxRef.current = { ...DEFAULT_BOX };

  const [view, setView] = useState('center');
  const [focusRequest, setFocusRequest] = useState(0);
  const [sheetPhase, setSheetPhase] = useSheetPhase(phase);
  const animating = phase === PHASE.ANALYZING || phase === PHASE.FINISHING;

  // ── Analysis: the camera follows the text from station to station ───────
  const client = useMemo(() => agentClient ?? (apiUrl ? createHttpClient(apiUrl) : createMockClient()), [agentClient, apiUrl]);
  const onAgent = useCallback((agentId) => setView(agentId), []);
  const stage = useAnalysis({ phase, submitted: state.submitted, client, reducedMotion, dispatch, onAgent });
  const agents = useMemo(() => deriveAgentStates(state.agentSteps), [state.agentSteps]);
  const progress = agents.filter((a) => a.status === AGENT_STATUS.DONE).length / agents.length;

  useEffect(() => {
    if (!animating) setView('center');
    if (phase === PHASE.FINISHING) setView('center');
  }, [phase, animating]);

  const onAbsorbed = useCallback(() => setSheetPhase(SHEET.RESTORING), [setSheetPhase]);
  const onRecomposed = useCallback(() => dispatch({ type: 'REVEAL' }), []);
  // What the recomposition shows: the text with every proposed correction.
  const preview = useMemo(() => {
    const all = Object.fromEntries(state.suggestions.map((s) => [s.id, { status: 'accepted' }]));
    return buildFinalText(state.submitted, state.suggestions, all);
  }, [state.submitted, state.suggestions]);

  // ── One line of caption ─────────────────────────────────────────────────
  const caption = useMemo(() => {
    if (phase === PHASE.ANALYZING) {
      const activeAgent = agents.find((a) => a.status === AGENT_STATUS.ACTIVE);
      if (activeAgent) return workingHeadline(activeAgent.id);
      const done = agents.filter((a) => a.status === AGENT_STATUS.DONE);
      const last = done[done.length - 1];
      return last ? doneHeadline(last.id, last.output) : { text: 'DocAgent lit votre texte…', alert: false };
    }
    if (phase === PHASE.FINISHING) return { text: 'Voici les corrections proposées', alert: false };
    return null;
  }, [phase, agents]);

  // Screen readers: each finished agent, then what to do next.
  const live = useMemo(() => {
    if (phase === PHASE.ANALYZING) {
      const done = agents.filter((a) => a.status === AGENT_STATUS.DONE);
      const last = done[done.length - 1];
      if (!last) return 'Analyse en cours.';
      const h = doneHeadline(last.id, last.output);
      return `${STATION_BY_ID[last.id].word} : ${h.alert ? 'Alerte, ' : ''}${h.text}`;
    }
    if (phase === PHASE.REVIEW) {
      return `Analyse terminée : ${countLabel(state.suggestions, {})}. Acceptez ou refusez chaque correction soulignée, puis téléchargez le texte corrigé.`;
    }
    return '';
  }, [phase, agents, state.suggestions]);

  const activeStation = phase === PHASE.ANALYZING ? agents.find((a) => a.status === AGENT_STATUS.ACTIVE)?.id ?? null : null;

  return (
    <group ref={roomRef} position={position} rotation={rotation}>
      <CameraRig view={view} roomRef={roomRef} active={active} reducedMotion={reducedMotion} />
      <RoomEnvironment quality={quality} reducedMotion={reducedMotion} />
      <Hall
        activeStation={activeStation}
        interactive={phase === PHASE.EDITING}
        reducedMotion={reducedMotion}
        onSelectStation={() => {}}
        onTable={() => setFocusRequest((n) => n + 1)}
        stationsClickable={false}
      />
      <Orb
        phase={animating ? (sheetPhase === SHEET.ABSORBING ? SHEET.ABSORBING : SHEET.RESTORING) : SHEET.IDLE}
        progress={progress}
        quality={quality}
        reducedMotion={reducedMotion}
        anchorRef={orbRef}
      />

      {/* The animation between the steps: the text as particles. */}
      <SheetRig view={view} visible={animating} reducedMotion={reducedMotion}>
        <Paper boxRef={boxRef} phase={sheetPhase} dim={false} reducedMotion={reducedMotion} />
        <TextParticles
          text={state.submitted || state.text}
          restoredText={preview}
          stage={stage}
          phase={animating ? sheetPhase : SHEET.RESULT}
          quality={quality}
          reducedMotion={reducedMotion}
          orbRef={orbRef}
          boxRef={boxRef}
          onAbsorbed={onAbsorbed}
          onRecomposed={onRecomposed}
        />
        <SortBoxes boxes={stage?.boxes ?? null} color={AGENT_BY_ID.organisateur.color} reducedMotion={reducedMotion} />
      </SheetRig>

      {showPanel && (
        <PanelPortal>
          <Overlay onExit={onExit} caption={caption} live={live} agents={agents} doc={{ state, dispatch, focusRequest }} />
        </PanelPortal>
      )}
    </group>
  );
}

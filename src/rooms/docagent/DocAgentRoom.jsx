import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PHASE, createInitialState, roomReducer } from './state/roomMachine.js';
import { PHASE as SHEET } from './scene/sheetPhases.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useQualityTier } from './hooks/useQualityTier.js';
import { useStationDemo } from './hooks/useStationDemo.js';
import { useRoomKeys } from './hooks/useRoomKeys.js';
import { RoomEnvironment } from './scene/RoomEnvironment.jsx';
import { Hall } from './scene/Hall.jsx';
import { Orb } from './scene/Orb.jsx';
import { TextParticles } from './scene/TextParticles.jsx';
import { SortBoxes } from './scene/SortBoxes.jsx';
import { GlassCard } from './scene/GlassCard.jsx';
import { Paper } from './scene/Paper.jsx';
import { CameraRig } from './scene/CameraRig.jsx';
import { PanelPortal } from './ui/PanelPortal.jsx';
import { Overlay } from './ui/Overlay.jsx';
import { EXAMPLE_TEXT, TEXT_LAYOUT, TIMINGS } from './constants.js';
import { NAV_ORDER, STATIONS, STATION_BY_ID, viewFor } from './layout.js';
import { createHttpClient, createMockClient } from './agents/agentClient.js';
import { AGENT_BY_ID, AGENT_STATUS, deriveAgentStates } from './agents/agentDefs.js';
import { useAnalysis } from './agents/useAnalysis.js';
import { doneHeadline, workingHeadline } from './agents/headlines.js';
import { exampleOutputs } from './agents/demo.js';
import { buildFiche } from './agents/fiche.js';
import { countLabel } from './agents/suggestions.js';

const DEFAULT_BOX = { left: -1.3, right: 1.3, top: TEXT_LAYOUT.top, bottom: -0.4, lineHeight: 0.13, lines: 6 };
const CARD_LOCAL = [0, 0.22, 0.25]; // the « Résume » demo card, in the sheet's space
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

/** The demo sheet glides to the current station (interruptible); hidden at the centre. */
function SheetRig({ view, reducedMotion, children }) {
  const ref = useRef(null);
  const ready = useRef(false);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    g.visible = view !== 'center'; // at the centre, the DOM document takes over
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

/**
 * DocAgent room — « DocAgent remet vos textes au propre. »
 * A document at the centre, five agent stations around it. Must be rendered
 * inside an R3F <Canvas>; it drives the camera while `active`.
 *
 * @param {object} props
 * @param {[number, number, number]} [props.position]  where the corridor places the room
 * @param {[number, number, number]} [props.rotation]
 * @param {boolean} [props.active=true]       false: the room leaves the camera and keyboard alone
 * @param {boolean} [props.showPanel=true]    mount the DOM overlay
 * @param {boolean} [props.captureKeys=true]  ← → Entrée Échap navigation
 * @param {() => void} [props.onExit]         « Quitter la salle » (hidden when absent)
 * @param {string} [props.initialText]        document loaded on arrival (default: the example)
 * @param {string} [props.apiUrl]             streaming backend; the local mock when absent
 * @param {{run: Function}} [props.agentClient]  custom client (overrides apiUrl)
 */
export default function DocAgentRoom({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  active = true,
  showPanel = true,
  captureKeys = true,
  onExit,
  initialText = EXAMPLE_TEXT,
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

  const running = phase === PHASE.ANALYZING;
  const [view, setView] = useState('center');
  const [replay, setReplay] = useState(0);
  const [guiding, setGuiding] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [hint, setHint] = useState(true);
  const [focusRequest, setFocusRequest] = useState(0);

  // ── Navigation ──────────────────────────────────────────────────────────
  const hideHint = useCallback(() => setHint(false), []);
  const goTo = useCallback(
    (id, { fromGuide = false } = {}) => {
      if (running) return; // the analysis keeps the visitor at the document
      if (!fromGuide) setGuiding(false);
      setHint(false);
      setView(id);
      setReplay((r) => r + 1); // same station again = replay its demo
    },
    [running],
  );
  const focusDocument = useCallback(() => {
    goTo('center');
    setFocusRequest((n) => n + 1);
  }, [goTo]);
  const step = useCallback(
    (dir) => {
      const stations = NAV_ORDER.slice(1);
      const i = stations.indexOf(view);
      const next = i < 0 ? (dir > 0 ? 0 : stations.length - 1) : (i + dir + stations.length) % stations.length;
      goTo(stations[next]);
    },
    [view, goTo],
  );

  // « Me guider »: the five stations, then back to the document.
  useEffect(() => {
    if (!guiding) return undefined;
    if (guideStep >= STATIONS.length) {
      setGuiding(false);
      setView('center');
      return undefined;
    }
    goTo(STATIONS[guideStep].id, { fromGuide: true });
    const id = setTimeout(() => setGuideStep((s) => s + 1), (reducedMotion ? 3 : TIMINGS.guideStep) * 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guiding, guideStep]);
  const toggleGuide = useCallback(() => {
    setHint(false);
    setGuideStep(0);
    if (guiding) setView('center');
    setGuiding((g) => !g);
  }, [guiding]);

  useRoomKeys({
    enabled: captureKeys && active && !running,
    onNext: () => step(1),
    onPrev: () => step(-1),
    onEnter: () => (view === 'center' ? setFocusRequest((n) => n + 1) : setReplay((r) => r + 1)),
    onEscape: () => goTo('center'),
    onAny: hideHint,
  });

  // ── Demos (stations) ────────────────────────────────────────────────────
  const demo = useStationDemo({ view, replay, enabled: !running && view !== 'center', reducedMotion });
  const demoFiche = useMemo(() => (demo.stage?.card ? buildFiche(exampleOutputs().result, EXAMPLE_TEXT) : null), [demo.stage?.card]);

  // ── Analysis ────────────────────────────────────────────────────────────
  const client = useMemo(() => agentClient ?? (apiUrl ? createHttpClient(apiUrl) : createMockClient()), [agentClient, apiUrl]);
  useAnalysis({ phase, submitted: state.submitted, client, reducedMotion, dispatch });
  const agents = useMemo(() => deriveAgentStates(state.agentSteps), [state.agentSteps]);
  const runStatuses = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a.status])), [agents]);
  const progress = agents.filter((a) => a.status === AGENT_STATUS.DONE).length / agents.length;

  useEffect(() => {
    if (running) {
      setGuiding(false);
      setView('center');
    }
  }, [running]);

  // ── One line of caption ─────────────────────────────────────────────────
  const caption = useMemo(() => {
    if (running) {
      const activeAgent = agents.find((a) => a.status === AGENT_STATUS.ACTIVE);
      if (activeAgent) return workingHeadline(activeAgent.id);
      const done = agents.filter((a) => a.status === AGENT_STATUS.DONE);
      const last = done[done.length - 1];
      return last ? doneHeadline(last.id, last.output) : { text: 'DocAgent lit votre texte…', alert: false };
    }
    return demo.caption ? { text: demo.caption, alert: false } : null;
  }, [running, agents, demo.caption]);

  // Screen readers: demo sentences, each finished agent, the analysis result.
  const live = useMemo(() => {
    if (running) {
      const done = agents.filter((a) => a.status === AGENT_STATUS.DONE);
      const last = done[done.length - 1];
      if (!last) return 'Analyse en cours.';
      const h = doneHeadline(last.id, last.output);
      return `${STATION_BY_ID[last.id].word} : ${h.alert ? 'Alerte, ' : ''}${h.text}`;
    }
    if (phase === PHASE.REVIEW) return `Analyse terminée : ${countLabel(state.suggestions, {})}. Les suggestions sont soulignées dans le texte.`;
    return caption?.text ?? '';
  }, [running, phase, agents, caption, state.suggestions]);

  const activeStation = running ? agents.find((a) => a.status === AGENT_STATUS.ACTIVE)?.id ?? null : STATION_BY_ID[view] ? view : null;

  return (
    <group ref={roomRef} position={position} rotation={rotation}>
      <CameraRig view={view} roomRef={roomRef} active={active} reducedMotion={reducedMotion} onInteract={hideHint} />
      <RoomEnvironment quality={quality} reducedMotion={reducedMotion} />
      <Hall
        activeStation={activeStation}
        interactive={!running}
        reducedMotion={reducedMotion}
        onSelectStation={goTo}
        onTable={focusDocument}
      />
      <Orb
        phase={running ? SHEET.RESTORING : SHEET.IDLE}
        progress={progress}
        quality={quality}
        reducedMotion={reducedMotion}
        anchorRef={orbRef}
      />

      <SheetRig view={view} reducedMotion={reducedMotion}>
        <Paper boxRef={boxRef} phase={SHEET.IDLE} dim={!!demo.stage?.dim} reducedMotion={reducedMotion} />
        <TextParticles
          text={EXAMPLE_TEXT}
          restoredText=""
          stage={demo.stage}
          phase={SHEET.IDLE}
          quality={quality}
          reducedMotion={reducedMotion}
          orbRef={orbRef}
          boxRef={boxRef}
        />
        <SortBoxes boxes={demo.stage?.boxes ?? null} color={AGENT_BY_ID.organisateur.color} reducedMotion={reducedMotion} />
        <GlassCard fiche={demoFiche} reducedMotion={reducedMotion} position={CARD_LOCAL} />
      </SheetRig>

      {showPanel && (
        <PanelPortal>
          <Overlay
            onExit={onExit}
            view={view}
            running={running}
            guiding={guiding}
            hint={hint}
            caption={caption}
            runStatuses={runStatuses}
            live={live}
            doc={{ state, dispatch, focusRequest }}
            onGo={goTo}
            onCenter={() => goTo('center')}
            onGuide={toggleGuide}
          />
        </PanelPortal>
      )}
    </group>
  );
}

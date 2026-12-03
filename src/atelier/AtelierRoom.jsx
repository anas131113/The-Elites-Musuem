import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { THEME_2046, ROOM_COLORS, prefersReducedMotion } from '../config/theme2046';
import { inkMaterial } from '../components/canvas/nightMode';
import { inkText, BRAND_TEXT } from '../components/canvas/neon';
import NeonFrame from '../components/canvas/NeonFrame';
import NeonFloor from '../components/canvas/corridor/NeonFloor';
import { WallTrim } from '../components/canvas/corridor/CorridorShell';
import { CheckMark } from '../escape/CheckMark';
import { announce } from '../escape/escapeStore';
import { AGENTS } from '../rooms/docagent/agents/agentDefs.js';
import AtelierScreen from './AtelierScreen';
import { useAtelier, setAtelier, getAtelier } from './atelierStore';
import { atelierReady, exitAtelier } from './atelierFlow';

/**
 * ATELIER DU CONSERVATEUR: the DocAgent room behind the corridor's studio door.
 * Same build as the Cyber room (src/escape/CyberRoom.jsx): away from the
 * corridor, reached behind a black fade, corridor wall drawing, trims, floor
 * grid, ceiling panels, all tinted amber (ROOM_COLORS.docagent).
 * Back wall: title + the teammate's 5 agents as stations that light up while
 * they work. Desk + chair; on the desk, the DocAgent screen (AtelierScreen).
 * Views: 'room' (entrance) and 'desk' (in front of the screen).
 * Esc: desk → room → corridor. "Retour au musée" sign always works.
 */
const ROOM_X = -60; // the Cyber room is at +60
const W = 9, D = 8, H = 3.5;
const HH = H / 2;
const BACK_Z = -D / 2;
const FLOOR = -HH;
const DESK = { w: 2.2, d: 0.8, top: FLOOR + 0.76, z: -2.3 };
const SCREEN_W = THEME_2046.atelier.screenWidth;
const SCREEN_H = SCREEN_W * THEME_2046.atelier.screenPx[1] / THEME_2046.atelier.screenPx[0];
const SCREEN_POS = [0, DESK.top + 0.08 + SCREEN_H / 2, -2.55];
const VIEWS = {
    room: new THREE.Vector3(0, 0.15, 3.2),
    desk: new THREE.Vector3(0, -0.12, SCREEN_POS[2] + 1.45),
};
const STATION_XS = [-2.1, -1.05, 0, 1.05, 2.1];
const STATION_Y = 0.62;

const AMBER = ROOM_COLORS.docagent;
const P = THEME_2046.palette;
const TITLE_FONT = '/fonts/CabinSketch-Bold.ttf';
const BODY_FONT = '/fonts/CabinSketch-Regular.ttf';

// ---------------------------------------------------------------------------

/** Outline box (edges only), the museum's drawn style. */
const edgeCache = new Map();
const lineMats = {};
const lineMat = (color) => {
    if (!lineMats[color]) {
        lineMats[color] = new THREE.LineBasicMaterial({ color, toneMapped: false });
        lineMats[color].defines = { NO_NIGHT_2046: '' };
    }
    return lineMats[color];
};
const OutlineBox = ({ size, color = P.line, fill = P.bg, ...props }) => {
    const key = size.join('x');
    if (!edgeCache.has(key)) {
        const g = new THREE.BoxGeometry(...size);
        edgeCache.set(key, { box: g, edges: new THREE.EdgesGeometry(g) });
    }
    const { box, edges } = edgeCache.get(key);
    return (
        <group {...props}>
            <mesh geometry={box} material={inkMaterial(fill)} />
            <lineSegments geometry={edges} material={lineMat(color)} />
        </group>
    );
};

const Desk = ({ deskRef, onClick }) => {
    const legH = DESK.top - FLOOR - 0.04;
    const lx = DESK.w / 2 - 0.08, lz = DESK.d / 2 - 0.08;
    return (
        <group position={[0, 0, DESK.z]} onClick={onClick}
            onPointerEnter={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
            onPointerLeave={() => { document.body.style.cursor = 'auto'; }}>
            <group ref={deskRef}>
                <OutlineBox size={[DESK.w, 0.05, DESK.d]} position={[0, DESK.top - 0.025, 0]} color={AMBER} />
            </group>
            {[[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].map(([x, z]) => (
                <OutlineBox key={`${x}${z}`} size={[0.05, legH, 0.05]} position={[x, FLOOR + legH / 2, z]} />
            ))}
            {/* drawer block + a few papers */}
            <OutlineBox size={[0.5, 0.32, DESK.d - 0.1]} position={[-DESK.w / 2 + 0.33, DESK.top - 0.21, 0]} />
            <OutlineBox size={[0.3, 0.01, 0.22]} position={[0.75, DESK.top + 0.006, 0.12]} rotation={[0, 0.25, 0]} fill={THEME_2046.palette.dim} />
            <OutlineBox size={[0.3, 0.01, 0.22]} position={[0.8, DESK.top + 0.016, 0.1]} rotation={[0, -0.1, 0]} fill={THEME_2046.palette.dim} />
        </group>
    );
};

const Chair = (props) => (
    <group {...props}>
        <OutlineBox size={[0.48, 0.05, 0.46]} position={[0, FLOOR + 0.46, 0]} />
        <OutlineBox size={[0.48, 0.5, 0.04]} position={[0, FLOOR + 0.74, 0.21]} />
        {[[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]].map(([x, z]) => (
            <OutlineBox key={`${x}${z}`} size={[0.04, 0.44, 0.04]} position={[x, FLOOR + 0.22, z]} />
        ))}
    </group>
);

/** Monitor body behind the HTML screen (stand + bezel). */
const Monitor = ({ onClick }) => (
    <group onClick={onClick}>
        <OutlineBox size={[SCREEN_W + 0.08, SCREEN_H + 0.08, 0.04]} position={[SCREEN_POS[0], SCREEN_POS[1], SCREEN_POS[2] - 0.03]} color={AMBER} />
        <OutlineBox size={[0.08, 0.1, 0.06]} position={[0, DESK.top + 0.05, SCREEN_POS[2] - 0.03]} />
        <OutlineBox size={[0.4, 0.015, 0.22]} position={[0, DESK.top + 0.008, SCREEN_POS[2] - 0.03]} />
    </group>
);

// ---- the five agent stations ----------------------------------------------

/** Small drawn icon per agent (the fonts have no emoji). */
const StationIcon = ({ id, color }) => {
    const m = inkMaterial(color);
    const bar = (w, h, x, y, r = 0) => (
        <mesh material={m} position={[x, y, 0]} rotation={[0, 0, r]}><planeGeometry args={[w, h]} /></mesh>
    );
    switch (id) {
        case 'analyste': // magnifier
            return (<group>
                <mesh material={m} position={[-0.015, 0.015, 0]}><ringGeometry args={[0.04, 0.052, 24]} /></mesh>
                {bar(0.06, 0.012, 0.042, -0.042, -Math.PI / 4)}
            </group>);
        case 'correcteur': // pen
            return (<group rotation={[0, 0, -Math.PI / 4]}>
                {bar(0.022, 0.1, 0, 0.01)}
                <mesh material={m} position={[0, -0.05, 0]} rotation={[0, 0, Math.PI]}><circleGeometry args={[0.016, 3]} /></mesh>
            </group>);
        case 'verificateur': // warning triangle
            return (<group>
                <mesh material={m} rotation={[0, 0, Math.PI / 2]}><ringGeometry args={[0.05, 0.064, 3]} /></mesh>
                {bar(0.01, 0.03, 0, 0.002)}
                {bar(0.01, 0.01, 0, -0.024)}
            </group>);
        case 'organisateur': // stacked blocks
            return (<group>{bar(0.1, 0.018, 0, 0.035)}{bar(0.07, 0.018, -0.015, 0)}{bar(0.1, 0.018, 0, -0.035)}</group>);
        default: // redacteur: page with lines
            return (<group>
                <NeonFrame width={0.085} height={0.11} bottom color={color} intensity={1} thickness={0.008} />
                {bar(0.05, 0.008, 0, 0.02)}{bar(0.05, 0.008, 0, 0)}{bar(0.035, 0.008, -0.008, -0.02)}
            </group>);
    }
};

const STATE_TEXT = { pending: 'en attente', active: 'au travail…', done: 'terminé' };

const Station = ({ agent, status, x, reducedMotion }) => {
    const glowRef = useRef();
    const lit = status !== 'pending';
    const color = lit ? AMBER : P.line;
    useFrame(({ clock }) => {
        const g = glowRef.current;
        if (!g) return;
        const base = status === 'active' ? 0.28 : status === 'done' ? 0.16 : 0;
        const pulse = status === 'active' && !reducedMotion ? 0.12 * Math.sin(clock.elapsedTime * THEME_2046.atelier.stationPulse * Math.PI) : 0;
        g.material.opacity = base + pulse;
        g.visible = base > 0;
    });
    const glowMat = useMemo(() => {
        const m = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
        m.defines = { NO_NIGHT_2046: '' };
        return m;
    }, []);
    useEffect(() => () => glowMat.dispose(), [glowMat]);
    return (
        <group position={[x, STATION_Y, BACK_Z + 0.03]}>
            <mesh material={inkMaterial(P.bg)}><planeGeometry args={[0.92, 0.5]} /></mesh>
            <mesh ref={glowRef} material={glowMat} position={[0, 0, 0.002]}><planeGeometry args={[0.92, 0.5]} /></mesh>
            <NeonFrame width={0.92} height={0.5} bottom color={color} intensity={lit ? 1 : 0.6} thickness={status === 'active' ? 0.016 : 0.009} position={[0, 0, 0.004]} />
            <group position={[-0.32, 0.07, 0.006]}><StationIcon id={agent.id} color={color} /></group>
            <Text font={TITLE_FONT} fontSize={0.075} {...inkText(lit ? AMBER : P.text)} anchorX="left" anchorY="middle" position={[-0.22, 0.08, 0.006]}>
                {agent.name}
            </Text>
            <Text font={BODY_FONT} fontSize={0.05} {...inkText(P.line)} anchorX="left" anchorY="middle" position={[-0.22, -0.02, 0.006]}>
                {STATE_TEXT[status]}
            </Text>
            {status === 'done' && <CheckMark size={0.14} color={AMBER} position={[0.33, -0.12, 0.008]} />}
        </group>
    );
};

const ExitSign = (props) => {
    const [hover, setHover] = useState(false);
    const c = hover ? AMBER : P.line;
    return (
        <group {...props}>
            <mesh
                material={inkMaterial(P.bg)}
                onClick={(e) => { e.stopPropagation(); exitAtelier(); }}
                onPointerEnter={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
                onPointerLeave={() => { setHover(false); document.body.style.cursor = 'auto'; }}
            >
                <planeGeometry args={[1.25, 0.3]} />
            </mesh>
            <NeonFrame width={1.25} height={0.3} bottom color={c} intensity={0.9} thickness={0.01} position={[0, 0, 0.003]} />
            {/* drawn arrow (no ⬅ glyph in the fonts) */}
            <mesh material={inkMaterial(c)} position={[-0.48, 0, 0.005]} rotation={[0, 0, Math.PI / 2]}>
                <circleGeometry args={[0.06, 3]} />
            </mesh>
            <Text font={BODY_FONT} fontSize={0.085} {...inkText(c)} anchorX="center" anchorY="middle" position={[0.08, 0, 0.005]}>
                Retour au musée
            </Text>
        </group>
    );
};

// ---------------------------------------------------------------------------

const AtelierRoom = () => {
    const { camera } = useThree();
    const anchorZ = useAtelier((s) => s.anchorZ) || 0;
    const view = useAtelier((s) => s.view);
    const origin = useMemo(() => new THREE.Vector3(ROOM_X, 0, anchorZ), [anchorZ]);
    const deskRef = useRef();
    const [agents, setAgents] = useState(null); // live agent states from the screen
    const reducedMotion = prefersReducedMotion();

    // Walls: corridor wall drawing, remapped by night mode like the corridor
    const wallTex = useTexture('/textures/corridor/wall_texture.webp');
    const tex = useMemo(() => {
        const t = wallTex.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(0.5, 0.5);
        t.needsUpdate = true;
        return t;
    }, [wallTex]);
    const wallMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e0e0e0', map: tex, side: THREE.DoubleSide }), [tex]);
    useEffect(() => () => { wallMat.dispose(); tex.dispose(); }, [wallMat, tex]);

    const geos = useMemo(() => {
        const rect = (w, h) => {
            const s = new THREE.Shape();
            s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2);
            return s;
        };
        return {
            back: new THREE.ShapeGeometry(rect(W, H)),
            side: new THREE.ShapeGeometry(rect(D, H)),
            wash: new THREE.BoxGeometry(W - 0.1, H - 0.1, D - 0.1),
        };
    }, []);
    useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

    const washMat = useMemo(() => {
        const m = new THREE.MeshBasicMaterial({
            color: AMBER, transparent: true, opacity: THEME_2046.atelier.washOpacity, side: THREE.BackSide,
            depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        });
        m.defines = { NO_NIGHT_2046: '' };
        return m;
    }, []);
    const panelMat = useMemo(() => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(AMBER).multiplyScalar(0.55), toneMapped: false, side: THREE.DoubleSide });
        m.defines = { NO_NIGHT_2046: '' };
        return m;
    }, []);
    useEffect(() => () => { washMat.dispose(); panelMat.dispose(); }, [washMat, panelMat]);

    // Arrival: camera at the entrance, then lift the fade
    useLayoutEffect(() => {
        camera.position.copy(origin).add(VIEWS.room);
        camera.rotation.set(0, 0, 0);
        const id = requestAnimationFrame(() => atelierReady());
        announce("Atelier du Conservateur. DocAgent : cliquez sur le bureau pour travailler. Échap pour revenir au musée.");
        return () => cancelAnimationFrame(id);
    }, [camera, origin]);

    // Camera: room ⇄ desk (instant with reduced motion)
    const firstView = useRef(true);
    useEffect(() => {
        if (firstView.current) { firstView.current = false; return; }
        const to = origin.clone().add(VIEWS[view]);
        gsap.killTweensOf(camera.position);
        camera.rotation.set(0, 0, 0);
        if (prefersReducedMotion()) camera.position.copy(to);
        else gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.0, ease: 'power2.inOut' });
        if (view === 'desk') announce('Au bureau. Échap pour vous lever.');
    }, [view, camera, origin]);

    // Esc: desk → room → corridor (always a way out)
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (getAtelier().view === 'desk') setAtelier({ view: 'room' });
            else exitAtelier();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const sitDown = useCallback((e) => { e?.stopPropagation?.(); setAtelier({ view: 'desk' }); }, []);
    const leaveDesk = useCallback(() => setAtelier({ view: 'room' }), []);

    const panelZs = [1.8, -1.6];
    const statusOf = (id) => agents?.find((a) => a.id === id)?.status ?? 'pending';

    return (
        <group position={origin.toArray()}>
            {/* Shell */}
            <mesh geometry={geos.back} material={wallMat} position={[0, 0, BACK_Z]} />
            <mesh geometry={geos.side} material={wallMat} position={[-W / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
            <mesh geometry={geos.side} material={wallMat} position={[W / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
            <mesh geometry={geos.back} material={wallMat} position={[0, 0, D / 2]} rotation={[0, Math.PI, 0]} />
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, FLOOR, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /></mesh>
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, HH, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /></mesh>
            <NeonFloor width={W} length={D} centerZ={0} y={FLOOR + 0.005} stripX={W / 2 - 0.3} />

            {/* Trims */}
            <group position={[0, 0, BACK_Z]}><WallTrim width={W} height={H} z={0.012} /></group>
            <group position={[-W / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}><WallTrim width={D} height={H} /></group>
            <group position={[W / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><WallTrim width={D} height={H} /></group>
            <group position={[0, 0, D / 2]} rotation={[0, Math.PI, 0]}><WallTrim width={W} height={H} /></group>

            {/* Ceiling light panels (amber) + ambient wash */}
            {panelZs.map((z) => [-2.2, 2.2].map((x) => (
                <mesh key={`${x}${z}`} material={panelMat} position={[x, HH - 0.006, z]} rotation={[Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[1.3, 0.5]} />
                </mesh>
            )))}
            <mesh geometry={geos.wash} material={washMat} />

            {/* Back wall: title, stations, exit */}
            <Text font={TITLE_FONT} fontSize={0.2} {...BRAND_TEXT} anchorX="center" anchorY="middle" position={[0, 1.35, BACK_Z + 0.03]} letterSpacing={0.05}>
                ATELIER DU CONSERVATEUR
            </Text>
            <Text font={BODY_FONT} fontSize={0.075} {...inkText(AMBER)} anchorX="center" anchorY="middle" position={[0, 1.1, BACK_Z + 0.03]}>
                DocAgent · cinq agents remettent vos textes au propre
            </Text>
            {AGENTS.map((a, i) => (
                <Station key={a.id} agent={a} x={STATION_XS[i]} status={statusOf(a.id)} reducedMotion={reducedMotion} />
            ))}
            <ExitSign position={[-3.6, -0.2, BACK_Z + 0.03]} />

            {/* Desk, chair, screen */}
            <Desk deskRef={deskRef} onClick={sitDown} />
            <Chair position={[1.45, 0, -1.55]} rotation={[0, -0.5, 0]} />
            <Monitor onClick={sitDown} />
            <AtelierScreen
                position={SCREEN_POS}
                occlude={[deskRef]}
                reducedMotion={reducedMotion}
                onAgents={setAgents}
                onLeaveDesk={leaveDesk}
                onExitMuseum={exitAtelier}
                onFocusScreen={view === 'room' ? sitDown : undefined}
            />
        </group>
    );
};

export default AtelierRoom;

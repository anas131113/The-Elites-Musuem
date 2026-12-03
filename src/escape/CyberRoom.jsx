import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { THEME_2046, ROOM_COLORS, prefersReducedMotion } from '../config/theme2046';
import { inkMaterial } from '../components/canvas/nightMode';
import { inkText, BRAND_TEXT, LINE_TEXT } from '../components/canvas/neon';
import NeonFrame from '../components/canvas/NeonFrame';
import NeonFloor from '../components/canvas/corridor/NeonFloor';
import { WallTrim } from '../components/canvas/corridor/CorridorShell';
import { Padlock } from './CyberLock';
import CyberTerminal from './CyberTerminal';
import CyberVictory from './CyberVictory';
import { CheckMark } from './CheckMark';
import { PUZZLES, BRIEFING } from './puzzles';
import { useEscape, setEscape, getEscape, announce, elapsedSeconds, formatTime } from './escapeStore';
import { roomReady, exitCyberRoom } from './cyberFlow';

/**
 * SALLE CYBER: the 3D escape room behind the corridor's Cyber door.
 * Built away from the corridor (x = ROOM_X) and reached behind a black fade.
 * Same drawn style as the corridor: remapped wall texture, trims, navy floor
 * grid, ceiling light panels. Dim coral "ambient" (an additive wash, the scene
 * is unlit) that turns teal on victory.
 * Three doors (WEB / CRYPTO / FORENSICS) → alcove with a terminal (CyberTerminal).
 */
const ROOM_X = 60; // room built away from the corridor
const W = 9, D = 9, H = 3.5;
const HH = H / 2;
const BACK_Z = -D / 2;
const DOOR_W = 1.15, DOOR_H = 2.25;
const DOOR_XS = [-2.7, 0, 2.7];
const ALCOVE_D = 2.0;
const ENTRY = new THREE.Vector3(0, 0.15, 3.2);

const CORAL = ROOM_COLORS.escape;
const TEAL = THEME_2046.escape.success;
const P = THEME_2046.palette;
const TITLE_FONT = '/fonts/CabinSketch-Bold.ttf';
const BODY_FONT = '/fonts/CabinSketch-Regular.ttf';

const doorState = (id, solved) =>
    solved.includes(id) ? 'solved' : (id === 1 || solved.includes(id - 1) ? 'open' : 'locked');
const stateColor = (st) => (st === 'solved' ? TEAL : st === 'open' ? P.line : CORAL);

// ---------------------------------------------------------------------------

const lineCache = {};
const lineMat = (color) => {
    if (!lineCache[color]) {
        lineCache[color] = new THREE.LineBasicMaterial({ color, toneMapped: false });
        lineCache[color].defines = { NO_NIGHT_2046: '' };
    }
    return lineCache[color];
};

const PuzzleDoor = ({ puzzle, x, state, active, onOpen, doorMeshRef, celebrateDelay }) => {
    const pivotRef = useRef();
    const lockRef = useRef();
    const checkRef = useRef();

    // Victory: the door checks light up one by one
    useEffect(() => {
        if (celebrateDelay == null || !checkRef.current || prefersReducedMotion()) return;
        gsap.fromTo(checkRef.current.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 0.6, delay: celebrateDelay, ease: 'back.out(2.5)' });
    }, [celebrateDelay]);
    const color = stateColor(state);
    const geo = useMemo(() => {
        const box = new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.05);
        return { box, edges: new THREE.EdgesGeometry(box) };
    }, []);
    useEffect(() => () => { geo.box.dispose(); geo.edges.dispose(); }, [geo]);

    // open / close the door when its terminal is active
    useEffect(() => {
        if (!pivotRef.current) return;
        const target = active ? 1.75 : 0;
        if (prefersReducedMotion()) pivotRef.current.rotation.y = target;
        else gsap.to(pivotRef.current.rotation, { y: target, duration: 0.7, ease: 'power2.out' });
    }, [active]);

    const click = (e) => {
        e.stopPropagation();
        if (state === 'locked') {
            announce(`Porte ${puzzle.id} verrouillée : résolvez d'abord la porte ${puzzle.id - 1}.`);
            if (lockRef.current && !prefersReducedMotion()) {
                gsap.fromTo(lockRef.current.rotation, { z: 0 }, { keyframes: [{ z: 0.3 }, { z: -0.3 }, { z: 0.15 }, { z: 0 }], duration: 0.4 });
            }
            return;
        }
        onOpen(puzzle.id);
    };

    return (
        <group position={[x, -HH + DOOR_H / 2, BACK_Z + 0.03]}>
            <NeonFrame width={DOOR_W + 0.08} height={DOOR_H + 0.04} color={color} intensity={0.95} thickness={0.014} position={[0, 0.01, 0.01]} />
            <group ref={pivotRef} position={[-DOOR_W / 2, 0, 0]}>
                <group position={[DOOR_W / 2, 0, 0]}>
                    <mesh
                        ref={doorMeshRef}
                        geometry={geo.box}
                        material={inkMaterial(P.bg)}
                        onClick={click}
                        onPointerEnter={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
                        onPointerLeave={() => { document.body.style.cursor = 'auto'; }}
                    />
                    <lineSegments geometry={geo.edges} material={lineMat(color)} />
                    {/* inner panel lines */}
                    <NeonFrame width={DOOR_W - 0.3} height={DOOR_H * 0.38} bottom color={P.line} intensity={0.5} thickness={0.006} position={[0, -DOOR_H * 0.22, 0.027]} />
                    {/* number, tag, title */}
                    <Text font={TITLE_FONT} fontSize={0.34} {...inkText(color)} anchorX="center" anchorY="middle" position={[0, DOOR_H * 0.3, 0.03]}>
                        {String(puzzle.id)}
                    </Text>
                    <Text font={TITLE_FONT} fontSize={0.14} {...BRAND_TEXT} anchorX="center" anchorY="middle" position={[0, DOOR_H * 0.13, 0.03]} letterSpacing={0.06}>
                        {puzzle.tag}
                    </Text>
                    <Text font={BODY_FONT} fontSize={0.075} {...LINE_TEXT} anchorX="center" anchorY="middle" position={[0, DOOR_H * 0.04, 0.03]} maxWidth={DOOR_W - 0.1} textAlign="center">
                        {puzzle.title}
                    </Text>
                    {state === 'locked' && (
                        <group ref={lockRef} position={[0, -DOOR_H * 0.22, 0.04]}>
                            <Padlock scale={1.1} />
                        </group>
                    )}
                    {state === 'solved' && (
                        <group ref={checkRef} position={[0, -DOOR_H * 0.22, 0.035]}>
                            <CheckMark size={0.34} />
                        </group>
                    )}
                    {state === 'open' && (
                        <Text font={BODY_FONT} fontSize={0.07} {...inkText(TEAL)} anchorX="center" anchorY="middle" position={[0, -DOOR_H * 0.22, 0.03]}>
                            OUVERT
                        </Text>
                    )}
                </group>
            </group>
        </group>
    );
};

const Alcove = ({ x }) => {
    const fill = inkMaterial(P.dim, { side: THREE.DoubleSide });
    const zc = BACK_Z - ALCOVE_D / 2;
    const w = DOOR_W + 0.5;
    return (
        <group position={[x, 0, 0]}>
            <mesh material={fill} position={[0, 0, BACK_Z - ALCOVE_D]}><planeGeometry args={[w, H]} /></mesh>
            <mesh material={fill} position={[-w / 2, 0, zc]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[ALCOVE_D, H]} /></mesh>
            <mesh material={fill} position={[w / 2, 0, zc]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[ALCOVE_D, H]} /></mesh>
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, -HH + 0.001, zc]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w, ALCOVE_D]} /></mesh>
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, HH - 0.001, zc]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[w, ALCOVE_D]} /></mesh>
        </group>
    );
};

/** Terminal monitor inside an alcove (the live screen is CyberTerminal). */
const Monitor = ({ x }) => {
    const z = BACK_Z - ALCOVE_D + 0.06;
    return (
        <group position={[x, -0.05, z]}>
            <mesh material={inkMaterial(P.bg)}><planeGeometry args={[1.32, 0.86]} /></mesh>
            <NeonFrame width={1.32} height={0.86} bottom color={P.line} intensity={0.8} thickness={0.012} position={[0, 0, 0.002]} />
            <mesh material={inkMaterial(P.line, { opacity: 0.6 })} position={[0, -0.6, -0.01]}><planeGeometry args={[0.08, 0.36]} /></mesh>
        </group>
    );
};

const Timer = (props) => {
    const [text, setText] = useState(() => formatTime(elapsedSeconds()));
    useEffect(() => {
        const id = setInterval(() => setText(formatTime(elapsedSeconds())), 1000);
        return () => clearInterval(id);
    }, []);
    return (
        <Text font={TITLE_FONT} fontSize={0.12} {...BRAND_TEXT} anchorX="center" anchorY="middle" {...props}>
            {`TEMPS  ${text}`}
        </Text>
    );
};

const Progress = ({ solved, ...props }) => (
    <group {...props}>
        {[1, 2, 3].map((id, i) => (
            <group key={id} position={[(i - 1) * 0.42, 0, 0]}>
                <mesh material={inkMaterial(solved.includes(id) ? TEAL : P.dim)}><planeGeometry args={[0.36, 0.07]} /></mesh>
            </group>
        ))}
        <Text font={BODY_FONT} fontSize={0.075} {...LINE_TEXT} anchorX="center" anchorY="top" position={[0, -0.08, 0]}>
            {`${solved.length} / 3 portes`}
        </Text>
    </group>
);

const ExitSign = (props) => {
    const [hover, setHover] = useState(false);
    const c = hover ? TEAL : P.line;
    return (
        <group {...props}>
            <mesh
                material={inkMaterial(P.bg)}
                onClick={(e) => { e.stopPropagation(); exitCyberRoom(); }}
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

const CyberRoom = () => {
    const { camera } = useThree();
    const anchorZ = useEscape((s) => s.roomAnchorZ) || 0;
    const solved = useEscape((s) => s.solved);
    const activePuzzle = useEscape((s) => s.activePuzzle);
    const victory = solved.length >= 3;
    const washRef = useRef();   // wash mesh
    const panelRef = useRef();  // one ceiling panel mesh (material shared by all panels)
    const doorMeshRefs = [useRef(), useRef(), useRef()];
    const origin = useMemo(() => new THREE.Vector3(ROOM_X, 0, anchorZ), [anchorZ]);

    // Walls: corridor wall drawing, remapped by night mode like the corridor
    const wallTex = useTexture('/textures/corridor/wall_texture.webp');
    const tex = useMemo(() => {
        const t = wallTex.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(0.5, 0.5); // ShapeGeometry UVs are in metres → 1 tile / 2 m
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
        const back = rect(W, H);
        DOOR_XS.forEach((x) => {
            const hole = new THREE.Path();
            const y0 = -HH, y1 = -HH + DOOR_H + 0.02, x0 = x - DOOR_W / 2 - 0.02, x1 = x + DOOR_W / 2 + 0.02;
            hole.moveTo(x0, y0); hole.lineTo(x1, y0); hole.lineTo(x1, y1); hole.lineTo(x0, y1); hole.lineTo(x0, y0);
            back.holes.push(hole);
        });
        return {
            back: new THREE.ShapeGeometry(back),
            side: new THREE.ShapeGeometry(rect(D, H)),
            front: new THREE.ShapeGeometry(rect(W, H)),
            wash: new THREE.BoxGeometry(W - 0.1, H - 0.1, D - 0.1),
        };
    }, []);
    useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

    const washMat = useMemo(() => {
        const m = new THREE.MeshBasicMaterial({
            color: CORAL, transparent: true, opacity: 0.06, side: THREE.BackSide,
            depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        });
        m.defines = { NO_NIGHT_2046: '' };
        return m;
    }, []);
    const panelMat = useMemo(() => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(CORAL).multiplyScalar(0.55), toneMapped: false, side: THREE.DoubleSide });
        m.defines = { NO_NIGHT_2046: '' };
        return m;
    }, []);
    useEffect(() => () => { washMat.dispose(); panelMat.dispose(); }, [washMat, panelMat]);

    // Lights: coral → teal on victory (smooth, instant with reduced motion)
    const target = useMemo(() => new THREE.Color(), []);
    useFrame((_, delta) => {
        target.set(victory ? TEAL : CORAL);
        const k = prefersReducedMotion() ? 1 : Math.min(1, delta * 1.5);
        washRef.current?.material.color.lerp(target, k);
        panelRef.current?.material.color.lerp(target.clone().multiplyScalar(0.55), k);
    });

    // Place the camera at the room entrance, then lift the fade
    const roomPose = useMemo(() => ({ pos: origin.clone().add(ENTRY), rotY: 0 }), [origin]);
    useLayoutEffect(() => {
        camera.position.copy(roomPose.pos);
        camera.rotation.set(0, 0, 0);
        const id = requestAnimationFrame(() => roomReady());
        announce('Salle Cyber. Opération Mémoire Effacée. Trois portes : web, crypto, forensics.');
        return () => cancelAnimationFrame(id);
    }, [camera, roomPose]);

    // Camera: room view ⇄ terminal of the active puzzle
    useEffect(() => {
        const reduced = prefersReducedMotion();
        let to;
        if (activePuzzle) {
            const x = DOOR_XS[activePuzzle - 1];
            to = origin.clone().add(new THREE.Vector3(x, -0.05, BACK_Z - ALCOVE_D + 1.2));
        } else {
            to = roomPose.pos.clone();
        }
        gsap.killTweensOf(camera.position);
        if (reduced) camera.position.copy(to);
        else gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: activePuzzle ? 1.3 : 1.0, delay: activePuzzle ? 0.35 : 0, ease: 'power2.inOut' });
        camera.rotation.set(0, 0, 0);
    }, [activePuzzle, camera, origin, roomPose]);

    // Esc: terminal → room, room → corridor
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (getEscape().activePuzzle) setEscape({ activePuzzle: null });
            else exitCyberRoom();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const openPuzzle = (id) => setEscape({ activePuzzle: id });
    const panelZs = [2, -1.5];

    return (
        <group position={origin.toArray()}>
            {/* Shell */}
            <mesh geometry={geos.back} material={wallMat} position={[0, 0, BACK_Z]} />
            <mesh geometry={geos.side} material={wallMat} position={[-W / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
            <mesh geometry={geos.side} material={wallMat} position={[W / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
            <mesh geometry={geos.front} material={wallMat} position={[0, 0, D / 2]} rotation={[0, Math.PI, 0]} />
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, -HH, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /></mesh>
            <mesh material={inkMaterial(P.bg, { side: THREE.DoubleSide })} position={[0, HH, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /></mesh>
            <NeonFloor width={W} length={D} centerZ={0} y={-HH + 0.005} stripX={W / 2 - 0.3} />

            {/* Trims */}
            <group position={[0, 0, BACK_Z]}>
                <WallTrim width={W} height={H} z={0.012} baseGaps={DOOR_XS.map((x) => [x - DOOR_W / 2 - 0.1, x + DOOR_W / 2 + 0.1])} />
            </group>
            <group position={[-W / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}><WallTrim width={D} height={H} /></group>
            <group position={[W / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><WallTrim width={D} height={H} /></group>

            {/* Ceiling light panels (tinted) + coral/teal ambient wash */}
            {panelZs.map((z) => (
                <group key={z}>
                    {[-2.2, 2.2].map((x) => (
                        <mesh key={x} ref={x < 0 && z === panelZs[0] ? panelRef : undefined} material={panelMat} position={[x, HH - 0.006, z]} rotation={[Math.PI / 2, 0, 0]}>
                            <planeGeometry args={[1.3, 0.5]} />
                        </mesh>
                    ))}
                </group>
            ))}
            <mesh ref={washRef} geometry={geos.wash} material={washMat} />

            {/* Back wall: title, briefing, timer, progress, exit */}
            {!victory && (
                <Text font={TITLE_FONT} fontSize={0.2} {...BRAND_TEXT} anchorX="center" anchorY="middle" position={[0, 1.42, BACK_Z + 0.03]} letterSpacing={0.05}>
                    OPÉRATION MÉMOIRE EFFACÉE
                </Text>
            )}
            {!victory && <group position={[0, 0.86, BACK_Z + 0.03]}>
                <mesh material={inkMaterial(P.dim, { opacity: 0.9 })}><planeGeometry args={[3.5, 0.66]} /></mesh>
                <NeonFrame width={3.5} height={0.66} bottom color={victory ? TEAL : CORAL} intensity={0.8} thickness={0.01} position={[0, 0, 0.003]} />
                <Text font={BODY_FONT} fontSize={0.075} {...inkText(P.text)} anchorX="center" anchorY="middle" position={[0, 0, 0.006]} maxWidth={3.25} textAlign="center" lineHeight={1.3}>
                    {BRIEFING}
                </Text>
            </group>}
            <Timer position={[3.35, 1.1, BACK_Z + 0.03]} />
            <Progress solved={solved} position={[3.35, 0.78, BACK_Z + 0.03]} />
            <ExitSign position={[-3.6, 0.92, BACK_Z + 0.03]} />

            {/* Doors, alcoves, terminals */}
            {PUZZLES.map((pz, i) => (
                <group key={pz.id}>
                    <Alcove x={DOOR_XS[i]} />
                    <Monitor x={DOOR_XS[i]} />
                    <PuzzleDoor
                        puzzle={pz}
                        x={DOOR_XS[i]}
                        state={doorState(pz.id, solved)}
                        active={activePuzzle === pz.id}
                        onOpen={openPuzzle}
                        doorMeshRef={doorMeshRefs[i]}
                        celebrateDelay={victory ? 0.3 + i * 0.45 : null}
                    />
                    {activePuzzle === pz.id && (
                        <CyberTerminal
                            puzzle={pz}
                            position={[DOOR_XS[i], -0.05, BACK_Z - ALCOVE_D + 0.07]}
                            occlude={[doorMeshRefs[i]]}
                            onBack={() => setEscape({ activePuzzle: null })}
                        />
                    )}
                </group>
            ))}

            {victory && <CyberVictory position={[0, 1.3, BACK_Z + 0.04]} />}
        </group>
    );
};

export default CyberRoom;

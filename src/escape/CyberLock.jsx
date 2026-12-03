import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { THEME_2046, ROOM_COLORS, prefersReducedMotion } from '../config/theme2046';
import { inkMaterial } from '../components/canvas/nightMode';
import { inkText, BRAND_TEXT } from '../components/canvas/neon';
import { LOCK_EVENT } from './lockEvents';

/**
 * SALLE CYBER lock: a coral outline padlock + an "accès restreint" plaque,
 * drawn on the door. Listens to window 'escape-lock' events:
 *   { action: 'shake' }  wrong click / wrong code
 *   { action: 'open' }   right code: shackle lifts, then the lock fades away
 * The sketch fonts have no emoji: the padlock icon is drawn, not typed.
 */
const CORAL = ROOM_COLORS.escape;
const P = THEME_2046.palette;
const FONT = '/fonts/CabinSketch-Bold.ttf';
const BODY_FONT = '/fonts/CabinSketch-Regular.ttf';


/** Outline padlock (body box edges + half-torus shackle). `scale` ≈ size in metres. */
export const Padlock = ({ color = CORAL, shackleRef, ...props }) => {
    const parts = useMemo(() => {
        const body = new THREE.BoxGeometry(0.22, 0.18, 0.05);
        const bodyEdges = new THREE.EdgesGeometry(body);
        const shackle = new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI);
        const line = new THREE.LineBasicMaterial({ color, toneMapped: false });
        line.defines = { NO_NIGHT_2046: '' };
        return { body, bodyEdges, shackle, line };
    }, [color]);
    useEffect(() => () => {
        parts.body.dispose(); parts.bodyEdges.dispose(); parts.shackle.dispose(); parts.line.dispose();
    }, [parts]);
    return (
        <group {...props}>
            <mesh geometry={parts.body} material={inkMaterial(P.bg)} scale={0.98} />
            <lineSegments geometry={parts.bodyEdges} material={parts.line} />
            <group ref={shackleRef} position={[0, 0.09, 0]}>
                <mesh geometry={parts.shackle} material={inkMaterial(color)} />
            </group>
            {/* keyhole */}
            <mesh material={inkMaterial(color)} position={[0, 0.01, 0.026]}>
                <circleGeometry args={[0.018, 12]} />
            </mesh>
            <mesh material={inkMaterial(color)} position={[0, -0.025, 0.026]}>
                <planeGeometry args={[0.012, 0.045]} />
            </mesh>
        </group>
    );
};

const CyberLock = ({ unlocked, lockPosition = [0, 0, 0.03], plaquePosition = [0, 0.62, 0.03] }) => {
    const lockRef = useRef();
    const shackleRef = useRef();
    const [hidden, setHidden] = useState(unlocked);

    useEffect(() => {
        const onEvent = (e) => {
            const g = lockRef.current;
            if (!g) return;
            const reduced = prefersReducedMotion();
            if (e.detail?.action === 'shake' && !reduced) {
                gsap.killTweensOf(g.rotation);
                gsap.fromTo(g.rotation, { z: 0 }, {
                    keyframes: [{ z: 0.25 }, { z: -0.25 }, { z: 0.15 }, { z: -0.1 }, { z: 0 }],
                    duration: 0.45, ease: 'power1.inOut',
                });
            }
            if (e.detail?.action === 'open') {
                if (reduced) { setHidden(true); return; }
                const tl = gsap.timeline({ onComplete: () => setHidden(true) });
                if (shackleRef.current) tl.to(shackleRef.current.position, { y: 0.15, duration: 0.35, ease: 'back.out(2)' });
                tl.to(g.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.4, ease: 'power2.in' }, '+=0.5');
            }
        };
        window.addEventListener(LOCK_EVENT, onEvent);
        return () => window.removeEventListener(LOCK_EVENT, onEvent);
    }, []);

    if (unlocked && hidden) return null;

    return (
        <group>
            <group ref={lockRef} position={lockPosition}>
                <Padlock shackleRef={shackleRef} scale={1.3} />
            </group>

            {/* Plaque */}
            <group position={plaquePosition}>
                <mesh material={inkMaterial(P.bg, { opacity: 0.92 })}>
                    <planeGeometry args={[0.92, 0.42]} />
                </mesh>
                <NeonPlaqueFrame />
                <Padlock scale={0.32} position={[-0.33, 0.13, 0.004]} />
                <Text font={FONT} fontSize={0.065} {...inkText(CORAL)} anchorX="left" anchorY="middle" position={[-0.27, 0.13, 0.005]} letterSpacing={0.04}>
                    ACCÈS RESTREINT
                </Text>
                <Text font={BODY_FONT} fontSize={0.04} {...inkText(P.text)} anchorX="center" anchorY="top" position={[0, 0.06, 0.005]} maxWidth={0.82} textAlign="center" lineHeight={1.25}>
                    Pour déverrouiller ce défi, trouvez le code caché dans le musée.
                </Text>
                <Text font={BODY_FONT} fontSize={0.04} {...BRAND_TEXT} anchorX="center" anchorY="top" position={[0, -0.09, 0.005]} maxWidth={0.82} textAlign="center">
                    Indice : regardez bien les tableaux…
                </Text>
            </group>
        </group>
    );
};

const NeonPlaqueFrame = () => {
    const m = inkMaterial(CORAL, { opacity: 0.8 });
    const w = 0.92, h = 0.42, t = 0.008;
    return (
        <group position={[0, 0, 0.002]}>
            {[[0, h / 2, w, t], [0, -h / 2, w, t], [w / 2, 0, t, h], [-w / 2, 0, t, h]].map(([x, y, bw, bh], i) => (
                <mesh key={i} material={m} position={[x, y, 0]}><planeGeometry args={[bw, bh]} /></mesh>
            ))}
        </group>
    );
};

export default CyberLock;

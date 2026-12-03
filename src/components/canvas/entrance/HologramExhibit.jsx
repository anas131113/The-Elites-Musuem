import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { THEME_2046, prefersReducedMotion } from '../../../config/theme2046';
import { BRAND_TEXT } from '../neon';

/**
 * Small "hologram exhibit" at the entrance (replaces the cat):
 * outline pedestal (silver-blue), faint light cone, wireframe globe (muted
 * teal) slowly turning and bobbing, "2046" label in ivory.
 * ~120 line segments, no textures, no Bloom. Still with prefers-reduced-motion.
 * Knobs: THEME_2046.hologram. Origin = floor point under the pedestal.
 */
const H = THEME_2046.hologram;
const P = THEME_2046.palette;

const PED_W = 0.5, PED_H = 0.55;  // pedestal size
const GLOBE_R = 0.22;
const GLOBE_Y = PED_H + 0.42;     // globe centre above the floor

// Materials keep their exact colour (opt out of the night remap)
const noNight = (m) => { m.defines = { NO_NIGHT_2046: '' }; return m; };

const HologramExhibit = (props) => {
    const globeRef = useRef();
    const animate = useMemo(() => !prefersReducedMotion(), []);

    const parts = useMemo(() => {
        const box = new THREE.BoxGeometry(PED_W, PED_H, PED_W);
        const capBox = new THREE.BoxGeometry(PED_W + 0.08, 0.05, PED_W + 0.08);
        const ico = new THREE.IcosahedronGeometry(GLOBE_R, 1);
        const pedEdges = new THREE.EdgesGeometry(box);
        const capEdges = new THREE.EdgesGeometry(capBox);
        const globeEdges = new THREE.EdgesGeometry(ico, 1);
        ico.dispose();
        const coneH = GLOBE_Y - GLOBE_R * 0.6 - PED_H;
        const cone = new THREE.CylinderGeometry(GLOBE_R * 1.1, 0.07, coneH, 24, 1, true);
        const mats = {
            line: noNight(new THREE.LineBasicMaterial({ color: P.line, transparent: true, opacity: 0.9 })),
            globe: noNight(new THREE.LineBasicMaterial({ color: H.color, transparent: true, opacity: H.lineOpacity })),
            fill: noNight(new THREE.MeshBasicMaterial({ color: P.bg })),
            cone: noNight(new THREE.MeshBasicMaterial({
                color: H.color, transparent: true, opacity: H.coneOpacity,
                side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
            })),
        };
        return { box, capBox, pedEdges, capEdges, globeEdges, cone, coneH, mats };
    }, []);
    useEffect(() => () => {
        ['box', 'capBox', 'pedEdges', 'capEdges', 'globeEdges', 'cone'].forEach((k) => parts[k].dispose());
        Object.values(parts.mats).forEach((m) => m.dispose());
    }, [parts]);

    useFrame(({ clock }, delta) => {
        if (!animate || !globeRef.current) return;
        globeRef.current.rotation.y += delta * (Math.PI * 2) / H.turnSeconds;
        globeRef.current.position.y = GLOBE_Y + Math.sin(clock.elapsedTime * (Math.PI * 2) / H.bobSeconds) * H.bobAmplitude;
    });

    return (
        <group {...props}>
            {/* Pedestal: navy fill (hides lines behind it) + outline */}
            <group position={[0, PED_H / 2, 0]}>
                <mesh geometry={parts.box} material={parts.mats.fill} scale={0.995} />
                <lineSegments geometry={parts.pedEdges} material={parts.mats.line} />
            </group>
            <group position={[0, PED_H + 0.025, 0]}>
                <mesh geometry={parts.capBox} material={parts.mats.fill} scale={0.995} />
                <lineSegments geometry={parts.capEdges} material={parts.mats.line} />
            </group>

            {/* Faint light cone */}
            <mesh geometry={parts.cone} material={parts.mats.cone} position={[0, PED_H + 0.05 + parts.coneH / 2, 0]} />

            {/* Wireframe globe */}
            <group ref={globeRef} position={[0, GLOBE_Y, 0]} rotation={[0.35, 0, 0.12]}>
                <lineSegments geometry={parts.globeEdges} material={parts.mats.globe} />
            </group>

            {/* Label on the pedestal front */}
            <Text
                font="/fonts/CabinSketch-Bold.ttf"
                fontSize={0.1}
                {...BRAND_TEXT}
                anchorX="center"
                anchorY="middle"
                position={[0, PED_H * 0.55, PED_W / 2 + 0.005]}
                letterSpacing={0.08}
            >
                2046
            </Text>
        </group>
    );
};

export default HologramExhibit;

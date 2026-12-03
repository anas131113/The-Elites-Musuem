import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { orbVertex, orbFragment, haloVertex, haloFragment } from '../shaders/orb.js';
import { ringVertex, ringFragment } from '../shaders/ring.js';
import { COLORS, ORB_CENTER, ORB_RADIUS, RING_SIZE } from '../constants.js';
import { PHASE, RUN_PHASES } from './sheetPhases.js';

const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

/** Per phase: [instability, charge, glow, scale] (no allocation per frame). */
const LOOKS = {
  [PHASE.IDLE]: [0.22, 0, 0.45, 1],
  [PHASE.ABSORBING]: [0.05, 1, 1, 1],
  [PHASE.RESTORING]: [0.03, 0.6, 1, 1],
  [PHASE.RECOMPOSING]: [0.05, 0.35, 1, 1],
  [PHASE.CRYSTALLIZING]: [0.02, 1, 1.2, 1.3],
  [PHASE.RESULT]: [0.05, 0, 1, 0], // the orb has become the card
};

/**
 * The orb above the table: it swallows the text and gives it back clean.
 * Its ring shows the progress of a run (agents done / 5).
 * `anchorRef` exposes the orb's Object3D (the text flies to it).
 */
export function Orb({ phase, progress, quality, reducedMotion, anchorRef }) {
  const groupRef = useRef(null);
  const live = useRef({ instability: 0.2, charge: 0, glow: 0.45, scale: 1, time: 0, progress: 0, ring: 0 });

  const geometry = useMemo(() => new THREE.IcosahedronGeometry(ORB_RADIUS, quality.orbDetail), [quality.orbDetail]);
  const res = useMemo(
    () => ({
      material: new THREE.ShaderMaterial({
        vertexShader: orbVertex,
        fragmentShader: orbFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uInstability: { value: 0.2 },
          uCharge: { value: 0 },
          uFlicker: { value: 0 },
          uGlow: { value: 0.45 },
          uCore: { value: new THREE.Color(COLORS.ember) },
          uDeep: { value: new THREE.Color(COLORS.emberDeep) },
          uRim: { value: new THREE.Color(COLORS.rimCold) },
        },
      }),
      halo: new THREE.PlaneGeometry(1, 1),
      haloMaterial: new THREE.ShaderMaterial({
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(COLORS.emberHot) }, uIntensity: { value: 0.5 } },
      }),
      ring: new THREE.PlaneGeometry(RING_SIZE, RING_SIZE),
      ringMaterial: new THREE.ShaderMaterial({
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPulse: { value: 0 },
          uFull: { value: new THREE.Color(COLORS.ember) },
          uLow: { value: new THREE.Color(COLORS.ember) },
          uTrack: { value: new THREE.Color(COLORS.nightHigh) },
        },
      }),
    }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);

  const haloRef = useRef(null);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const l = live.current;
    const look = LOOKS[phase] ?? LOOKS[PHASE.IDLE];
    const inst = look[0];
    const charge = look[1];
    const glow = look[2];
    const scale = look[3];
    l.instability = damp(l.instability, reducedMotion ? 0.03 : inst, 2.5, dt);
    l.charge = damp(l.charge, charge, 2, dt);
    l.glow = damp(l.glow, glow, 3, dt);
    l.scale = damp(l.scale, scale, reducedMotion ? 30 : 4, dt);
    l.progress = damp(l.progress, progress, 4, dt);
    l.ring = damp(l.ring, RUN_PHASES.has(phase) ? 1 : 0, 3, dt);
    if (!reducedMotion) l.time += dt;

    const u = res.material.uniforms;
    u.uTime.value = l.time;
    u.uInstability.value = l.instability;
    u.uCharge.value = l.charge;
    u.uGlow.value = l.glow;
    u.uFlicker.value = reducedMotion ? 0 : 0.2 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 9.7));

    const g = groupRef.current;
    if (g) {
      g.visible = l.scale > 0.01;
      g.scale.setScalar(Math.max(l.scale, 0.0001));
      g.position.set(ORB_CENTER[0], ORB_CENTER[1] + (reducedMotion ? 0 : Math.sin(l.time * 0.8) * 0.03), ORB_CENTER[2]);
    }
    if (haloRef.current) haloRef.current.scale.setScalar(1.6 + l.charge * 1.0);
    res.haloMaterial.uniforms.uIntensity.value = (0.3 + l.charge * 0.6) * l.glow;

    const r = res.ringMaterial.uniforms;
    r.uProgress.value = l.progress;
    r.uOpacity.value = l.ring;
    r.uTime.value = state.clock.elapsedTime;
  });

  return (
    <group ref={groupRef} position={ORB_CENTER}>
      <group ref={anchorRef} />
      <Billboard>
        <mesh ref={haloRef} geometry={res.halo} material={res.haloMaterial} renderOrder={0} />
        <mesh geometry={res.ring} material={res.ringMaterial} renderOrder={3} />
      </Billboard>
      <mesh geometry={geometry} material={res.material} renderOrder={1} />
    </group>
  );
}

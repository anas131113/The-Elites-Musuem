import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { PHASE } from './sheetPhases.js';

const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));
const MARGIN_X = 0.32;
const MARGIN_Y = 0.24;

/**
 * The sheet itself: a dark glass page behind the text particles, sized to
 * the text box every frame. It keeps the text readable whatever stands
 * behind it, and fades while the text is inside the orb.
 */
export function Paper({ boxRef, phase, dim, reducedMotion }) {
  const meshRef = useRef(null);
  const frameRef = useRef(null);
  const res = useMemo(
    () => ({
      geometry: new THREE.PlaneGeometry(1, 1),
      // Writes depth: whatever stands behind the page stays behind the text.
      material: new THREE.MeshBasicMaterial({ color: '#0b1430', transparent: true, opacity: 0, depthWrite: true, toneMapped: false }),
      frame: new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)),
      frameMaterial: new THREE.LineBasicMaterial({ color: COLORS.ember, transparent: true, opacity: 0, toneMapped: false }),
    }),
    [],
  );
  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);

  const k = useRef(0);
  useFrame((_, delta) => {
    const show = (phase === PHASE.IDLE || phase === PHASE.RESTORING || phase === PHASE.RECOMPOSING) && !dim;
    k.current = reducedMotion ? (show ? 1 : 0) : damp(k.current, show ? 1 : 0, phase === PHASE.RESTORING ? 2.5 : 5, Math.min(delta, 0.1));
    const b = boxRef.current;
    const w = b.right - b.left + MARGIN_X * 2;
    const h = b.top - b.bottom + MARGIN_Y * 2;
    for (const m of [meshRef.current, frameRef.current]) {
      if (!m) continue;
      m.visible = k.current > 0.01;
      m.position.set((b.left + b.right) / 2, (b.top + b.bottom) / 2, -0.06);
      m.scale.set(w, h, 1);
    }
    res.material.opacity = 0.97 * k.current;
    res.frameMaterial.opacity = 0.55 * k.current;
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={res.geometry} material={res.material} renderOrder={1} />
      <lineSegments ref={frameRef} geometry={res.frame} material={res.frameMaterial} renderOrder={1} />
    </group>
  );
}

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createCanvasTexture, roundRect, SANS, wrapLines } from './canvasText.js';

const W = 512;
const H = 256;
const SIZE = [0.86, 0.43];
const GAP = 0.95;
const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

function drawBox(t, { label, value }, color) {
  const { ctx } = t;
  ctx.clearRect(0, 0, W, H);
  roundRect(ctx, 6, 6, W - 12, H - 12, 28);
  ctx.fillStyle = 'rgba(10, 30, 24, 0.82)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 46px ${SANS}`;
  ctx.fillStyle = color;
  ctx.fillText(label, W / 2, 78);
  ctx.font = `600 38px ${SANS}`;
  ctx.fillStyle = '#fbf3e2';
  const lines = wrapLines(ctx, value, W - 60, 2);
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 140 + i * 48 + (lines.length === 1 ? 20 : 0)));
  t.update();
}

/**
 * « Range »: three glowing boxes under the sheet (Qui / Quand / Quoi),
 * appearing one after the other.
 * @param {{boxes: Array<{label: string, value: string}>|null}} props
 */
export function SortBoxes({ boxes, color, y = -0.78, reducedMotion }) {
  const res = useMemo(
    () => ({
      textures: [0, 1, 2].map(() => createCanvasTexture(W, H)),
      geometry: new THREE.PlaneGeometry(...SIZE),
    }),
    [],
  );
  const materials = useMemo(
    () =>
      res.textures.map(
        (t) => new THREE.MeshBasicMaterial({ map: t.texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      ),
    [res],
  );
  useEffect(
    () => () => {
      res.textures.forEach((t) => t.dispose());
      res.geometry.dispose();
      materials.forEach((m) => m.dispose());
    },
    [res, materials],
  );

  useEffect(() => {
    if (!boxes) return;
    boxes.slice(0, 3).forEach((b, i) => drawBox(res.textures[i], b, color));
  }, [boxes, color, res]);

  const refs = useRef([]);
  const live = useRef({ t: 0, k: [0, 0, 0] });
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const l = live.current;
    l.t = boxes ? l.t + dt : 0;
    for (let i = 0; i < 3; i++) {
      const on = boxes && (reducedMotion || l.t > i * 0.35) ? 1 : 0;
      l.k[i] = reducedMotion ? on : damp(l.k[i], on, 7, dt);
      const m = refs.current[i];
      if (!m) continue;
      m.visible = l.k[i] > 0.005;
      m.scale.setScalar(0.6 + 0.4 * l.k[i]);
      m.position.y = y - (1 - l.k[i]) * 0.25;
      materials[i].opacity = l.k[i];
    }
  });

  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          geometry={res.geometry}
          material={materials[i]}
          position={[(i - 1) * GAP, y, 0.05]}
          renderOrder={6}
          visible={false}
        />
      ))}
    </group>
  );
}

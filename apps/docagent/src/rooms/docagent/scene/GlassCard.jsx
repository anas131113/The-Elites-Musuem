import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { createCanvasTexture, roundRect, SANS, SERIF, wrapLines } from './canvasText.js';

const W = 1024;
const H = 720;
export const CARD_SIZE = [2.5, (2.5 * H) / W];
const PAD = 64;
const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

function pill(ctx, x, y, label, { bg, border, color }) {
  ctx.font = `600 27px ${SANS}`;
  const w = ctx.measureText(label).width + 36;
  roundRect(ctx, x, y, w, 46, 23);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 18, y + 24);
  return w;
}

/** Draws the card: title, date, people, alerts, then summary or before/after. */
function drawCard(ctx, fiche, compare, mix) {
  ctx.clearRect(0, 0, W, H);
  // Glass.
  roundRect(ctx, 6, 6, W - 12, H - 12, 46);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(46, 62, 120, 0.86)');
  g.addColorStop(1, 'rgba(14, 20, 46, 0.9)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 214, 160, 0.65)';
  ctx.stroke();
  const shine = ctx.createLinearGradient(0, 0, 0, 160);
  shine.addColorStop(0, 'rgba(255,255,255,0.12)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  roundRect(ctx, 10, 10, W - 20, 150, 42);
  ctx.fillStyle = shine;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let y = PAD + 18;
  ctx.font = `700 25px ${SANS}`;
  ctx.fillStyle = COLORS.ember;
  ctx.fillText('TEXTE REMIS AU PROPRE', PAD, y);

  y += 62;
  ctx.font = `600 52px ${SERIF}`;
  ctx.fillStyle = COLORS.ivory;
  for (const line of wrapLines(ctx, fiche.title, W - PAD * 2, 2)) {
    ctx.fillText(line, PAD, y);
    y += 60;
  }

  // Pills: date, people, alerts (icon + word, never color alone).
  y += 2;
  let x = PAD;
  const pills = [];
  if (fiche.date) pills.push({ label: `Date : ${fiche.date}`, style: { bg: 'rgba(255,255,255,0.08)', border: 'rgba(255,255,255,0.3)', color: COLORS.ivory } });
  for (const p of fiche.people) {
    pills.push({
      label: p.missingSurname ? `${p.name} · nom de famille ?` : p.name,
      style: { bg: 'rgba(154,216,255,0.12)', border: 'rgba(154,216,255,0.6)', color: '#dff2ff' },
    });
  }
  for (const a of fiche.alerts) {
    pills.push({ label: `⚠ Alerte : ${a.label}`, style: { bg: 'rgba(160,30,20,0.6)', border: 'rgba(255,140,120,0.9)', color: '#ffe3dc' } });
  }
  for (const p of pills) {
    ctx.font = `600 27px ${SANS}`;
    const w = ctx.measureText(p.label).width + 36;
    if (x + w > W - PAD && x > PAD) {
      x = PAD;
      y += 58;
    }
    x += pill(ctx, x, y, p.label, p.style) + 12;
  }
  y += pills.length ? 100 : 40;

  ctx.textBaseline = 'alphabetic';
  if (!compare) {
    ctx.font = `400 34px ${SERIF}`;
    ctx.fillStyle = COLORS.ivory;
    for (const line of wrapLines(ctx, fiche.abstract, W - PAD * 2, 2)) {
      ctx.fillText(line, PAD, y);
      y += 46;
    }
    return;
  }
  // Before / after: cross-fade driven by the slider.
  const room = H - y - 40;
  const draw = (label, text, alpha) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.font = `700 24px ${SANS}`;
    ctx.fillStyle = label === 'Avant' ? '#ffb3a6' : '#b8f5cf';
    ctx.fillText(label === 'Avant' ? 'AVANT' : 'APRÈS', PAD, y);
    ctx.font = `400 27px ${SERIF}`;
    ctx.fillStyle = COLORS.ivory;
    const maxLines = Math.max(2, Math.floor((room - 36) / 35));
    let ly = y + 40;
    for (const line of wrapLines(ctx, text.replace(/\n+/g, ' '), W - PAD * 2, maxLines)) {
      ctx.fillText(line, PAD, ly);
      ly += 35;
    }
    ctx.globalAlpha = 1;
  };
  draw('Avant', fiche.original, 1 - mix);
  draw('Après', fiche.text, mix);
}

/**
 * The result: a glass card in 3D. Content is drawn into a texture; the
 * buttons live in the DOM overlay (accessible), not on the card.
 * @param {object} props
 * @param {object|null} props.fiche      buildFiche() output, null hides the card
 * @param {boolean} [props.compare]      show before / after instead of the summary
 * @param {number}  [props.mix]          0 = before, 1 = after
 */
export function GlassCard({ fiche, compare = false, mix = 1, reducedMotion, position = [0, 0, 0] }) {
  const groupRef = useRef(null);
  const res = useMemo(() => {
    const t = createCanvasTexture(W, H);
    return {
      t,
      geometry: new THREE.PlaneGeometry(...CARD_SIZE),
      material: new THREE.MeshBasicMaterial({ map: t.texture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }),
      glow: new THREE.PlaneGeometry(CARD_SIZE[0] * 1.35, CARD_SIZE[1] * 1.45),
      glowMaterial: new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(COLORS.emberHot) }, uOpacity: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ vec2 d = abs(vUv - 0.5) * 2.0; float r = max(d.x, d.y); float g = pow(max(1.0 - r, 0.0), 1.6); gl_FragColor = vec4(uColor * g * uOpacity * 0.5, 1.0); }',
      }),
    };
  }, []);
  useEffect(
    () => () => {
      res.t.dispose();
      res.geometry.dispose();
      res.material.dispose();
      res.glow.dispose();
      res.glowMaterial.dispose();
    },
    [res],
  );

  useEffect(() => {
    if (!fiche) return;
    drawCard(res.t.ctx, fiche, compare, mix);
    res.t.update();
  }, [fiche, compare, mix, res]);

  const live = useRef({ k: 0 });
  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const l = live.current;
    l.k = reducedMotion ? (fiche ? 1 : 0) : damp(l.k, fiche ? 1 : 0, 5, Math.min(delta, 0.1));
    g.visible = l.k > 0.005;
    g.scale.setScalar(0.3 + 0.7 * l.k);
    res.material.opacity = l.k;
    res.glowMaterial.uniforms.uOpacity.value = l.k;
  });

  return (
    <group ref={groupRef} position={position} visible={false}>
      <mesh geometry={res.glow} material={res.glowMaterial} position={[0, 0, -0.02]} renderOrder={6} />
      <mesh geometry={res.geometry} material={res.material} renderOrder={7} />
    </group>
  );
}

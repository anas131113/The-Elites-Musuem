import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { createTextSampler } from '../text/sampleText.js';
import { particlesVertex, particlesFragment } from '../shaders/particles.js';
import { AGENT_TIMINGS, COLORS, MARKS_TEXTURE_SIZE, TEXT_LAYOUT, TIMINGS } from '../constants.js';
import { PHASE } from './sheetPhases.js';
import { MARK, makeMarks } from '../agents/effects.js';
import { diffSpan } from '../agents/textEdits.js';

const OFF = -1000;
const BOLT_POINTS = 16;
const INK_OPACITY = 0.9;
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * The sheet: text rendered as GPU particles, in the local space of its parent
 * group (which the room moves from station to station).
 *
 * - IDLE: `text` (the example), or a station demo through `stage`.
 * - Run: absorbed into the orb, re-emerges, `stage` swaps in each agent's
 *   version and per-character marks, golden wave, folds back into the orb.
 * Reports the visible text box (sheet-local) into `boxRef`.
 */
export function TextParticles({
  text,
  restoredText,
  stage,
  phase,
  quality,
  reducedMotion,
  orbRef,
  boxRef,
  onAbsorbed,
  onRecomposed,
  onCrystallized,
}) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const groupRef = useRef(null);

  // ── GPU resources ───────────────────────────────────────────────────────
  const { geometry, buffers } = useMemo(() => {
    const n = quality.maxPoints;
    const buf = {
      position: new Float32Array(n * 3),
      aChar: new Float32Array(n),
      aOrder: new Float32Array(n),
      aRand: new Float32Array(n * 4),
      aBirth: new Float32Array(n),
    };
    const g = new THREE.BufferGeometry();
    const dyn = (arr, itemSize) => new THREE.BufferAttribute(arr, itemSize).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(buf.position, 3));
    g.setAttribute('aChar', dyn(buf.aChar, 1));
    g.setAttribute('aOrder', dyn(buf.aOrder, 1));
    g.setAttribute('aRand', dyn(buf.aRand, 4));
    g.setAttribute('aBirth', dyn(buf.aBirth, 1));
    g.setDrawRange(0, 0);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8);
    return { geometry: g, buffers: buf };
  }, [quality.maxPoints]);

  const marksTex = useMemo(() => {
    const data = new Uint8Array(MARKS_TEXTURE_SIZE * 4);
    const tex = new THREE.DataTexture(data, MARKS_TEXTURE_SIZE, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return { data, tex };
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particlesVertex,
        fragmentShader: particlesFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uClock: { value: 0 },
          uForgetFront: { value: 0 },
          uAshSpan: { value: 12 },
          uEdgeWidth: { value: 4 },
          uAbsorb: { value: 0 },
          uAssemble: { value: 1 },
          uOrbCenter: { value: new THREE.Vector3(0, 1, -0.5) },
          uPointSize: { value: 0.015 },
          uProjScale: { value: 500 },
          uOpacity: { value: INK_OPACITY },
          uColorInk: { value: new THREE.Color(COLORS.ivory) },
          uColorEdge: { value: new THREE.Color(COLORS.emberHot) },
          uColorAsh: { value: new THREE.Color(COLORS.ash) },
          uMarks: { value: marksTex.tex },
          uMarksSize: { value: MARKS_TEXTURE_SIZE },
          uMarkTime: { value: OFF },
          uMarkEnd: { value: OFF },
          uMarkColor: { value: new THREE.Color(COLORS.ember) },
          uConflictMid: { value: -1 },
          uCalm: { value: 0 },
        },
      }),
    [marksTex],
  );

  // Lightning bolt between two contradicting words (a camera-facing ribbon).
  const bolt = useMemo(() => {
    const positions = new Float32Array(BOLT_POINTS * 2 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < BOLT_POINTS - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(index);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffd2c8'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    return { geometry: g, material: m, positions, a: new THREE.Vector3(), b: new THREE.Vector3(), active: false, next: 0 };
  }, []);

  const sampler = useMemo(() => createTextSampler(), []);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      material.dispose();
      marksTex.tex.dispose();
      sampler.dispose();
      bolt.geometry.dispose();
      bolt.material.dispose();
    },
    [material, marksTex, sampler, bolt],
  );

  // ── Rebuild: text → particle targets ────────────────────────────────────
  const births = useRef([]);
  const shown = useRef('');
  const count = useRef(0);
  const canvasWidth = useRef(0);

  /**
   * @param {'typing'|'fresh'|'reborn'} mode
   *   typing  new chars after the common prefix condense from sparks
   *   fresh   no birth animation; the layout is re-fitted to the text
   *   reborn  only `reborn` ranges condense from sparks
   */
  const rebuild = (nextText, mode = 'fresh', reborn = null) => {
    const { camera, clock } = get();
    const now = clock.elapsedTime;
    const calm = reducedMotion;

    if (mode === 'fresh' || mode === 'reborn' || calm) {
      births.current = new Array(nextText.length).fill(OFF);
      if (mode === 'reborn' && reborn && !calm) {
        const total = reborn.reduce((n, [s, e]) => n + Math.max(0, e - s), 0);
        const stagger = Math.min(0.02, 0.9 / Math.max(total, 1));
        let k = 0;
        for (const [s, e] of reborn) {
          for (let i = Math.max(0, s); i < Math.min(e, nextText.length); i++) births.current[i] = now + k++ * stagger;
        }
      }
    } else {
      const prev = shown.current;
      let p = 0;
      const max = Math.min(prev.length, nextText.length);
      while (p < max && prev[p] === nextText[p]) p++;
      const added = nextText.length - p;
      const stagger = added > 8 ? Math.min(0.012, 1.2 / added) : 0;
      const next = births.current.slice(0, p);
      for (let i = 0; i < added; i++) next.push(now + i * stagger);
      births.current = next;
    }
    shown.current = nextText;

    // Fit the sheet to what the camera sees.
    groupRef.current?.getWorldPosition(_v);
    const vp = get().viewport.getCurrentViewport(camera, _v);
    const worldWidth = Math.min(TEXT_LAYOUT.maxWorldWidth, vp.width * 0.8);
    const base = worldWidth < 2 ? 1000 : 1440; // canvas px for fontPx 64
    if (mode === 'fresh' || !canvasWidth.current) {
      canvasWidth.current = Math.round(base * 2);
      for (const k of [1, 1.2, 1.4, 1.6, 1.8]) {
        if (sampler.countLines(nextText, base * k) <= TEXT_LAYOUT.fitLines) {
          canvasWidth.current = Math.round(base * k);
          break;
        }
      }
    }

    const res = sampler.sample(nextText, {
      canvasWidth: canvasWidth.current,
      worldWidth,
      step: quality.sampleStep,
      maxPoints: quality.maxPoints,
      maxLines: TEXT_LAYOUT.maxLines,
      top: TEXT_LAYOUT.top,
      births: births.current,
      out: buffers,
    });
    // Centre the block horizontally on the widest line.
    if (res.box) {
      const shift = -(res.box.left + res.box.right) / 2;
      for (let i = 0; i < res.count; i++) buffers.position[i * 3] += shift;
      res.box.left += shift;
      res.box.right += shift;
      if (boxRef) Object.assign(boxRef.current, res.box);
    }
    count.current = res.count;

    for (const name of ['position', 'aChar', 'aOrder', 'aRand', 'aBirth']) {
      const attr = geometry.getAttribute(name);
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, res.count * attr.itemSize);
      attr.needsUpdate = true;
    }
    geometry.setDrawRange(0, res.count);
    if (res.pointWorldSize) material.uniforms.uPointSize.value = res.pointWorldSize * 0.82;
  };

  /** Average position of the particles of chars [s, e). */
  const centroid = (s, e, out) => {
    let n = 0;
    out.set(0, 0, 0);
    for (let i = 0; i < count.current; i++) {
      const c = buffers.aChar[i];
      if (c >= s && c < e) {
        out.x += buffers.position[i * 3];
        out.y += buffers.position[i * 3 + 1];
        out.z += buffers.position[i * 3 + 2];
        n++;
      }
    }
    if (n) out.multiplyScalar(1 / n);
    return n > 0;
  };

  /** Uploads a mark set (or fades the current one out when null). */
  const applyMarks = (marks) => {
    const u = material.uniforms;
    const now = get().clock.elapsedTime;
    if (!marks) {
      u.uMarkEnd.value = Math.min(u.uMarkEnd.value, now);
      bolt.active = false;
      return;
    }
    const { data, tex } = marksTex;
    data.fill(0);
    for (const [s, e, kind] of marks.items) {
      const end = Math.min(e, MARKS_TEXTURE_SIZE);
      for (let i = Math.max(0, s); i < end; i++) data[i * 4] = kind;
    }
    tex.needsUpdate = true;
    u.uMarkColor.value.set(marks.color);
    u.uMarkTime.value = now;
    u.uMarkEnd.value = now + marks.durationS;

    // Contradiction: the two sides push apart, a bolt links them.
    const conflicts = marks.items.filter((m) => m[2] === MARK.CONFLICT).sort((x, y) => x[0] - y[0]);
    bolt.active = false;
    u.uConflictMid.value = -1;
    if (conflicts.length >= 2) {
      const first = conflicts[0];
      const last = conflicts[conflicts.length - 1];
      u.uConflictMid.value = (first[1] + last[0]) / 2;
      if (centroid(first[0], first[1], bolt.a) && centroid(last[0], last[1], bolt.b)) {
        bolt.active = true;
        bolt.next = 0;
      }
    }
  };

  // ── Text at rest (IDLE, no demo) ────────────────────────────────────────
  const stageRef = useRef(stage);
  stageRef.current = stage;
  useEffect(() => {
    if (phase !== PHASE.IDLE || stage) return undefined;
    const id = setTimeout(() => {
      if (shown.current && text !== shown.current) rebuild(text, 'reborn', [[0, text.length]]);
      else rebuild(text, 'fresh');
      applyMarks(null);
    }, 60);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, phase, !!stage, size.width, size.height]);

  // ── Phase-driven animations ─────────────────────────────────────────────
  const callbacks = useRef({ onAbsorbed, onRecomposed, onCrystallized });
  callbacks.current = { onAbsorbed, onRecomposed, onCrystallized };
  const firstPhase = useRef(true);

  useEffect(() => {
    const u = material.uniforms;
    const run = (target, to, duration, ease, done) => {
      if (reducedMotion) {
        target.value = to;
        return gsap.delayedCall(Math.min(duration, 0.4), () => done?.());
      }
      return gsap.to(target, { value: to, duration, ease, onComplete: () => done?.() });
    };
    let tween = null;
    gsap.killTweensOf([u.uAbsorb, u.uAssemble]);

    if (phase === PHASE.IDLE) {
      u.uAbsorb.value = 0;
      if (!firstPhase.current) {
        // Back at the table: the example re-emerges from the orb.
        rebuild(text, 'fresh');
        applyMarks(null);
        u.uAssemble.value = 0;
        tween = run(u.uAssemble, 1, 1.2, 'power2.out');
      } else u.uAssemble.value = 1;
    } else if (phase === PHASE.ABSORBING) {
      // The submitted text appears on the sheet, then the orb swallows it.
      applyMarks(null);
      rebuild(text, 'fresh');
      u.uAssemble.value = 1;
      u.uAbsorb.value = 0;
      tween = reducedMotion
        ? run(u.uAbsorb, 1, TIMINGS.absorb, 'power2.in', () => callbacks.current.onAbsorbed?.())
        : gsap.to(u.uAbsorb, {
            value: 1,
            delay: 0.45,
            duration: TIMINGS.absorb - 0.45,
            ease: 'power2.in',
            onComplete: () => callbacks.current.onAbsorbed?.(),
          });
    } else if (phase === PHASE.RESTORING) {
      rebuild(stageRef.current?.text ?? text, 'fresh');
      applyMarks(null);
      u.uAbsorb.value = 0;
      u.uAssemble.value = 0;
      tween = run(u.uAssemble, 1, AGENT_TIMINGS.emerge, 'power2.out');
    } else if (phase === PHASE.RECOMPOSING) {
      u.uAssemble.value = 1;
      u.uAbsorb.value = 0;
      if (restoredText !== shown.current) rebuild(restoredText, 'reborn', diffSpan(shown.current, restoredText));
      applyMarks(makeMarks([[0, restoredText.length, MARK.HIGHLIGHT]], COLORS.ember, TIMINGS.recompose));
      tween = gsap.delayedCall(reducedMotion ? 0.6 : TIMINGS.recompose, () => callbacks.current.onRecomposed?.());
    } else if (phase === PHASE.CRYSTALLIZING) {
      applyMarks(null);
      tween = run(u.uAbsorb, 1, TIMINGS.crystallize, 'power2.in', () => callbacks.current.onCrystallized?.());
    } else if (phase === PHASE.RESULT) {
      u.uAbsorb.value = 1;
    }
    firstPhase.current = false;
    return () => tween?.kill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Demo / agent versions of the text (after the phase effect above).
  useEffect(() => {
    if (!stage || stage.text === shown.current) return;
    if (phase !== PHASE.IDLE && phase !== PHASE.RESTORING) return;
    rebuild(stage.text, stage.reborn ? 'reborn' : 'typing', stage.reborn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage?.text]);

  useEffect(() => {
    if (phase === PHASE.IDLE || phase === PHASE.RESTORING) applyMarks(stage?.marks ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage?.marks]);

  // « Résume » demo: the sheet fades behind the card.
  useEffect(() => {
    const u = material.uniforms.uOpacity;
    const to = stage?.dim ? 0.12 : INK_OPACITY;
    if (reducedMotion) {
      u.value = to;
      return undefined;
    }
    const t = gsap.to(u, { value: to, duration: 0.6, ease: 'power1.out' });
    return () => t.kill();
  }, [stage?.dim, reducedMotion, material]);

  // ── Per-frame ───────────────────────────────────────────────────────────
  const boltRef = useRef(null);
  useFrame((state, delta) => {
    const u = material.uniforms;
    const g = groupRef.current;
    if (!reducedMotion && phase === PHASE.IDLE) u.uTime.value += Math.min(delta, 0.1);
    u.uClock.value = state.clock.elapsedTime;
    u.uCalm.value = reducedMotion ? 1 : 0;

    // Orb position in the sheet's local space (the sheet moves around).
    if (g && orbRef?.current) {
      orbRef.current.getWorldPosition(_v);
      g.worldToLocal(_v);
      u.uOrbCenter.value.copy(_v);
    }

    const cam = state.camera;
    const fov = cam.isPerspectiveCamera ? cam.fov : 50;
    u.uProjScale.value = (state.size.height * state.gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));

    // Bolt: jagged path regenerated ~15×/s, visible while the marks live.
    const mesh = boltRef.current;
    if (!mesh) return;
    const now = state.clock.elapsedTime;
    const life = bolt.active ? 1 - THREE.MathUtils.smoothstep(now, u.uMarkEnd.value, u.uMarkEnd.value + 0.5) : 0;
    if (life <= 0.001) {
      if (mesh.visible) mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const flicker = reducedMotion ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(now * 23));
    bolt.material.opacity = life * flicker * THREE.MathUtils.smoothstep(now, u.uMarkTime.value + 0.2, u.uMarkTime.value + 0.5);
    if (now < bolt.next) return;
    bolt.next = now + (reducedMotion ? 1e9 : 0.066);
    _a.copy(bolt.a).setZ(bolt.a.z + 0.12);
    _b.copy(bolt.b).setZ(bolt.b.z + 0.12);
    const dx = _b.x - _a.x;
    const dy = _b.y - _a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const p = bolt.positions;
    for (let i = 0; i < BOLT_POINTS; i++) {
      const t = i / (BOLT_POINTS - 1);
      const jag = i === 0 || i === BOLT_POINTS - 1 || reducedMotion ? 0 : (Math.random() - 0.5) * 0.14;
      const arc = Math.sin(t * Math.PI) * 0.18; // bows over the text
      const x = _a.x + dx * t + nx * jag;
      const y = _a.y + dy * t + ny * jag + arc;
      const w = 0.012 + 0.01 * Math.sin(t * Math.PI);
      p[i * 6] = x + nx * w;
      p[i * 6 + 1] = y + ny * w;
      p[i * 6 + 2] = _a.z;
      p[i * 6 + 3] = x - nx * w;
      p[i * 6 + 4] = y - ny * w;
      p[i * 6 + 5] = _a.z;
    }
    bolt.geometry.getAttribute('position').needsUpdate = true;
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
      <mesh ref={boltRef} geometry={bolt.geometry} material={bolt.material} frustumCulled={false} renderOrder={4} visible={false} />
    </group>
  );
}

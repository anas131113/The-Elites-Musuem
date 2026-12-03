import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { COLORS, SIGN, TABLE } from '../constants.js';
import { STATIONS } from '../layout.js';
import { createCanvasTexture, SANS } from './canvasText.js';

const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));
const CLICK_TOLERANCE_PX = 8; // a drag to look around is not a click

/** Click that ignores drags (look-around). */
const clickHandler = (fn) => (e) => {
  e.stopPropagation();
  if (e.delta > CLICK_TOLERANCE_PX) return;
  fn();
};

function useHoverCursor() {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered) return undefined;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);
  return {
    hovered,
    bind: {
      onPointerOver: (e) => {
        e.stopPropagation();
        setHovered(true);
      },
      onPointerOut: () => setHovered(false),
    },
  };
}

// ─── Sign on the back wall ──────────────────────────────────────────────────
function Sign() {
  const res = useMemo(() => {
    const W = 2048;
    const H = 300;
    const t = createCanvasTexture(W, H);
    const { ctx } = t;
    ctx.clearRect(0, 0, W, H);
    // Largest font that fits, glow included.
    let px = 150;
    do {
      ctx.font = `700 ${px}px ${SANS}`;
      px -= 4;
    } while (ctx.measureText(SIGN.text).width > W - 160 && px > 40);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Neon: wide warm glow, then a hot core.
    for (const [blur, color] of [
      [60, 'rgba(255,140,40,0.9)'],
      [24, 'rgba(255,179,71,1)'],
      [6, 'rgba(255,230,190,1)'],
    ]) {
      ctx.shadowBlur = blur;
      ctx.shadowColor = color;
      ctx.fillStyle = '#ffe9c4';
      ctx.fillText(SIGN.text, W / 2, H / 2);
    }
    t.update();
    const height = (SIGN.width * H) / W;
    return {
      t,
      plane: new THREE.PlaneGeometry(SIGN.width, height),
      wall: new THREE.PlaneGeometry(SIGN.width + 3, height + 2.4),
      material: new THREE.MeshBasicMaterial({ map: t.texture, transparent: true, depthWrite: false, toneMapped: false }),
      wallMaterial: new THREE.MeshBasicMaterial({ color: '#0c1533', toneMapped: false }),
    };
  }, []);
  useEffect(
    () => () => {
      res.t.dispose();
      res.plane.dispose();
      res.wall.dispose();
      res.material.dispose();
      res.wallMaterial.dispose();
    },
    [res],
  );
  return (
    <group position={SIGN.position}>
      <mesh geometry={res.wall} material={res.wallMaterial} position={[0, 0, -0.05]} />
      <mesh geometry={res.plane} material={res.material} renderOrder={1} />
    </group>
  );
}

// ─── Central table ──────────────────────────────────────────────────────────
function Table({ onClick, clickable }) {
  const { hovered, bind } = useHoverCursor();
  const res = useMemo(
    () => ({
      top: new THREE.CylinderGeometry(TABLE.radius, TABLE.radius * 0.96, 0.08, 64),
      leg: new THREE.CylinderGeometry(0.16, 0.28, TABLE.y, 24),
      rim: new THREE.TorusGeometry(TABLE.radius, 0.018, 8, 96),
      pool: new THREE.CircleGeometry(TABLE.radius * 0.94, 64),
      hit: new THREE.CylinderGeometry(TABLE.radius, TABLE.radius, 1.6, 24),
      topMat: new THREE.MeshBasicMaterial({ color: '#25345f', toneMapped: false }),
      legMat: new THREE.MeshBasicMaterial({ color: '#141e3d', toneMapped: false }),
      rimMat: new THREE.MeshBasicMaterial({ color: COLORS.ember, toneMapped: false }),
      poolMat: new THREE.MeshBasicMaterial({
        color: '#ffcf8a',
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    }),
    [],
  );
  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);
  useFrame((_, dt) => {
    res.rimMat.color.set(COLORS.ember).multiplyScalar(hovered && clickable ? 1.6 : 1);
    res.poolMat.opacity = damp(res.poolMat.opacity, hovered && clickable ? 0.3 : 0.16, 6, Math.min(dt, 0.1));
  });
  return (
    <group>
      <mesh geometry={res.leg} material={res.legMat} position={[0, TABLE.y / 2, 0]} />
      <mesh geometry={res.top} material={res.topMat} position={[0, TABLE.y, 0]} />
      <mesh geometry={res.rim} material={res.rimMat} position={[0, TABLE.y + 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={res.pool} material={res.poolMat} position={[0, TABLE.y + 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      {clickable && (
        <mesh
          geometry={res.hit}
          material={res.hitMat}
          position={[0, TABLE.y + 0.75, 0.1]}
          onClick={clickHandler(onClick)}
          {...bind}
        />
      )}
    </group>
  );
}

// ─── Station icons (simple 3D shapes) ───────────────────────────────────────
function buildIcon(id, color) {
  const main = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.35), toneMapped: false });
  const light = new THREE.MeshBasicMaterial({ color: '#fff7e8', toneMapped: false });
  const geos = [];
  const group = new THREE.Group();
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.scale.set(...scale);
    group.add(m);
  };
  switch (id) {
    case 'analyste': // eye
      add(new THREE.SphereGeometry(0.2, 32, 16), main, [0, 0, 0], [0, 0, 0], [1.35, 0.68, 0.5]);
      add(new THREE.SphereGeometry(0.085, 24, 12), dark, [0, 0, 0.075]);
      add(new THREE.SphereGeometry(0.03, 12, 8), light, [0.03, 0.03, 0.14]);
      break;
    case 'correcteur': // pencil
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 6), main, [0.03, 0.03, 0], [0, 0, -Math.PI / 4]);
      add(new THREE.ConeGeometry(0.055, 0.12, 6), light, [-0.13, -0.13, 0], [0, 0, (3 * Math.PI) / 4]);
      add(new THREE.CylinderGeometry(0.058, 0.058, 0.06, 6), dark, [0.17, 0.17, 0], [0, 0, -Math.PI / 4]);
      break;
    case 'verificateur': // magnifier
      add(new THREE.TorusGeometry(0.13, 0.032, 12, 40), main, [0.04, 0.05, 0]);
      add(new THREE.CircleGeometry(0.11, 32), dark, [0.04, 0.05, -0.005]);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), main, [-0.12, -0.12, 0], [0, 0, Math.PI / 4]);
      break;
    case 'organisateur': // boxes
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) {
        add(new THREE.BoxGeometry(0.15, 0.15, 0.15), x * y > 0 ? main : dark, [x, y, 0]);
      }
      break;
    default: // summary card
      add(new THREE.BoxGeometry(0.34, 0.24, 0.03), dark);
      for (const [y, w] of [[0.06, 0.24], [0, 0.24], [-0.06, 0.15]]) add(new THREE.BoxGeometry(w, 0.025, 0.02), main, [(w - 0.24) / 2, y, 0.025]);
  }
  return {
    group,
    dispose() {
      geos.forEach((g) => g.dispose());
      main.dispose();
      dark.dispose();
      light.dispose();
    },
  };
}

function Station({ station, active, enabled, reducedMotion, onSelect }) {
  const { hovered, bind } = useHoverCursor();
  const iconRef = useRef(null);
  const glowRef = useRef(null);
  const res = useMemo(() => {
    const word = createCanvasTexture(512, 160);
    const { ctx } = word;
    ctx.font = `700 96px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fbf3e2';
    ctx.fillText(station.word, 256, 84);
    word.update();
    return {
      icon: buildIcon(station.id, station.color),
      word,
      wordGeo: new THREE.PlaneGeometry(0.92, 0.29),
      wordMat: new THREE.MeshBasicMaterial({ map: word.texture, transparent: true, depthWrite: false, toneMapped: false }),
      pedestal: new THREE.CylinderGeometry(0.3, 0.38, 0.9, 32),
      pedestalMat: new THREE.MeshBasicMaterial({ color: '#1b2750', toneMapped: false }),
      cap: new THREE.CylinderGeometry(0.31, 0.31, 0.04, 32),
      capMat: new THREE.MeshBasicMaterial({ color: station.color, toneMapped: false }),
      beam: new THREE.CylinderGeometry(0.26, 0.3, 1.1, 32, 1, true),
      beamMat: new THREE.MeshBasicMaterial({
        color: station.color,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      hit: new THREE.CylinderGeometry(0.55, 0.55, 2.4, 16),
      hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    };
  }, [station]);
  useEffect(
    () => () => {
      res.icon.dispose();
      res.word.dispose();
      for (const k of ['wordGeo', 'wordMat', 'pedestal', 'pedestalMat', 'cap', 'capMat', 'beam', 'beamMat', 'hit', 'hitMat']) res[k].dispose();
    },
    [res],
  );

  const live = useRef({ scale: 1, glow: 0.08 });
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const l = live.current;
    const focus = active || (hovered && enabled);
    l.scale = damp(l.scale, focus ? 1.25 : 1, 6, dt);
    l.glow = damp(l.glow, active ? 0.22 : hovered && enabled ? 0.15 : 0.08, 6, dt);
    if (iconRef.current) {
      iconRef.current.scale.setScalar(l.scale * 1.35);
      if (!reducedMotion) iconRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.8 + station.index) * 0.5;
      iconRef.current.position.y = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 1.3 + station.index) * 0.04;
    }
    res.beamMat.opacity = l.glow;
  });

  return (
    <group position={station.position}>
      <mesh geometry={res.pedestal} material={res.pedestalMat} position={[0, 0.45, 0]} />
      <mesh geometry={res.cap} material={res.capMat} position={[0, 0.91, 0]} />
      <mesh ref={glowRef} geometry={res.beam} material={res.beamMat} position={[0, 1.48, 0]} />
      <Billboard position={[0, 1.62, 0]}>
        <group ref={iconRef}>
          <primitive object={res.icon.group} />
        </group>
        <mesh geometry={res.wordGeo} material={res.wordMat} position={[0, 0.5, 0]} renderOrder={5} />
      </Billboard>
      {enabled && (
        <mesh
          geometry={res.hit}
          material={res.hitMat}
          position={[0, 1.2, 0]}
          onClick={clickHandler(() => onSelect(station.id))}
          {...bind}
        />
      )}
    </group>
  );
}

/**
 * The room's furniture: sign, table, five stations.
 * @param {object} props
 * @param {string|null} props.activeStation  highlighted station id
 * @param {boolean} props.interactive         clicks enabled (not during a run)
 */
export function Hall({ activeStation, interactive, reducedMotion, onSelectStation, onTable, stationsClickable = true }) {
  return (
    <group>
      <Sign />
      <Table onClick={onTable} clickable={interactive} />
      {STATIONS.map((s) => (
        <Station
          key={s.id}
          station={s}
          active={activeStation === s.id}
          enabled={interactive && stationsClickable}
          reducedMotion={reducedMotion}
          onSelect={onSelectStation}
        />
      ))}
    </group>
  );
}

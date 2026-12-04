import { useRef, useMemo, useState, useEffect, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, Billboard, Edges, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { DATA, AUDIT, ANOMALY_BY_ID, DOMAIN_COLORS, ANOMALY_COLOR, dd, useDD, showsCorrected } from './store.js';

// Police locale (aucune dépendance CDN pendant la démo). Sous-ensemble latin : pas de ✓ ⚠ →
const FONT = 'undefined';
const GOLD = '#f5c451';
const CYAN = '#46e6ff';
const SLOTS = [0, -1.7, 1.7, -3.4, 3.4, -5.1]; // x par rang : le n°1 au centre
const HEIGHT_PER = 0.22;                        // hauteur 3D par innovation
const RING_R = 5.2;
const RING_Y = 4.9;
const QUAR = new THREE.Vector3(-7.6, 0.9, -4.4); // cage de quarantaine (côté gauche, hors HUD)
const EMITTER = new THREE.Vector3(0, 7.0, 0);    // scanner laser
// vecteurs de travail du rig caméra (une seule salle montée à la fois)
const V_O = new THREE.Vector3();
const V_P = new THREE.Vector3();
const V_L = new THREE.Vector3();

// Plans caméra par étape (repère local de la salle). Décalés en x pour laisser la place au HUD à droite.
const POSES = [
  { pos: [1.4, 2.4, 9.2], look: [1.4, 2.0, 0] },       // Résultat : face au podium
  { pos: [-3.2, 6.4, 9.6], look: [0.6, 3.8, 0] },      // Source : l'anneau de données
  { pos: [0.6, 8.2, 10.8], look: [0.6, 1.6, -0.5] },   // Rejouer : vue plongeante (quarantaine à gauche)
  { pos: [1.6, 2.4, 8.4], look: [1.6, 1.8, 0] },       // Décider
  { pos: [1.9, 2.2, -3.2], look: [1.9, 2.2, -9.6] },   // Journal : le monolithe
];

/* ---------- Colonne du podium ---------- */
function Column({ domaine, slot, count, excluded, leader }) {
  const g = useRef();
  const body = useRef();
  const label = useRef();
  const crown = useRef();
  const color = leader ? GOLD : DOMAIN_COLORS[domaine];

  useLayoutEffect(() => {
    g.current.position.x = SLOTS[slot];
    body.current.scale.y = 0.001;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 2.6);
    const h = excluded ? 0.001 : count * HEIGHT_PER;
    g.current.position.x += (SLOTS[slot] - g.current.position.x) * k;   // échange de places
    body.current.scale.y += (h - body.current.scale.y) * k;              // montée / descente
    body.current.position.y = body.current.scale.y / 2;
    label.current.position.y = body.current.scale.y + 0.55;
    if (crown.current) {
      crown.current.position.y = body.current.scale.y + 1.35;
      crown.current.rotation.y += dt * 1.2;
    }
  });

  return (
    <group ref={g} position-y={0.16}>
      <mesh ref={body}>
        <boxGeometry args={[0.95, 1, 0.95]} />
        <meshBasicMaterial color={color} transparent opacity={leader ? 0.75 : 0.45} fog={false} />
        <Edges color={color} />
        {leader && (
          <mesh scale={[1.45, 1.02, 1.45]}>
            <cylinderGeometry args={[0.5, 0.5, 1, 32, 1, true]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.12} side={THREE.DoubleSide} fog={false} depthWrite={false} />
          </mesh>
        )}
      </mesh>

      <Billboard ref={label}>
        <Text fontSize={0.2} color="#e8edf7" anchorY="bottom" position-y={0.32}>{domaine}</Text>
        <Text fontSize={excluded ? 0.2 : 0.38} color={excluded ? ANOMALY_COLOR : color} anchorY="bottom" position-y={-0.1}>
          {excluded ? 'EXCLU' : String(count)}
        </Text>
      </Billboard>

      {leader && (
        <group ref={crown}>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.42, 0.04, 8, 48]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} fog={false} />
          </mesh>
          <mesh position-y={0.32}>
            <octahedronGeometry args={[0.16]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} fog={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/* ---------- Anneau des 46 réussites ---------- */
function DataNodes({ posMap, reveal, corrected, selectedId, scanId, hoveredId, setHoveredId }) {
  const meshes = useRef([]);
  const angle = useRef(0);
  const geo = useMemo(() => new THREE.BoxGeometry(0.26, 0.26, 0.26), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const quarIndex = useMemo(() => new Map(AUDIT.anomalies.map((a, i) => [a.id, i])), []);
  const nodes = useMemo(() => [...DATA]
    .sort((a, b) => (a.domaine || '~').localeCompare(b.domaine || '~', 'fr') || a.id - b.id)
    .map((r, i, arr) => ({ r, a: (i / arr.length) * Math.PI * 2, anomaly: ANOMALY_BY_ID.get(r.id) })), []);

  useLayoutEffect(() => {
    nodes.forEach((n, i) => posMap.set(n.r.id, meshes.current[i].position));
  }, [nodes, posMap]);

  useFrame((state, dt) => {
    angle.current += dt * 0.07;
    const t = state.clock.elapsedTime;
    nodes.forEach((n, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const quarantined = n.anomaly && corrected;
      if (quarantined) {
        const qi = quarIndex.get(n.r.id);
        tmp.set(QUAR.x + ((qi % 2) - 0.5) * 0.55, QUAR.y + Math.floor(qi / 2) * 0.55 - 0.25, QUAR.z);
      } else {
        const a = n.a + angle.current;
        tmp.set(Math.cos(a) * RING_R, RING_Y + Math.sin(a * 3 + t * 0.6) * 0.15, Math.sin(a) * RING_R);
      }
      m.position.lerp(tmp, 1 - Math.exp(-dt * (n.anomaly ? 2.5 : 6)));

      const focus = n.r.id === selectedId || n.r.id === scanId;
      let s = focus ? 1.8 : n.r.id === hoveredId ? 1.4 : 1;
      if (n.anomaly && reveal) {
        s *= 1 + 0.22 * Math.sin(t * 6 + i);                          // pulsation
        if (!quarantined && Math.random() < 0.06) m.position.x += (Math.random() - 0.5) * 0.14; // glitch
      }
      m.scale.setScalar(s);
      m.rotation.x += dt * 0.6;
      m.rotation.y += dt * 0.4;
    });
  });

  return nodes.map((n, i) => {
    const isAnom = n.anomaly && reveal;
    const focus = n.r.id === selectedId || n.r.id === scanId;
    const color = focus ? '#ffffff' : isAnom ? ANOMALY_COLOR : DOMAIN_COLORS[n.r.domaine?.trim() || 'Non classé'];
    return (
      <mesh
        key={n.r.id}
        ref={el => { meshes.current[i] = el; }}
        geometry={geo}
        onPointerOver={e => { e.stopPropagation(); setHoveredId(n.r.id); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHoveredId(null); document.body.style.cursor = ''; }}
        onClick={e => { e.stopPropagation(); dd.set({ selectedId: n.r.id }); }}
      >
        <meshBasicMaterial color={color} transparent opacity={isAnom || focus ? 1 : 0.8} toneMapped={false} fog={false} />
      </mesh>
    );
  });
}

/* ---------- Étiquette du cube survolé ---------- */
function HoverLabel({ posMap, id }) {
  const ref = useRef();
  const r = DATA.find(x => x.id === id);
  useFrame(() => {
    const p = posMap.get(id);
    if (p && ref.current) ref.current.position.set(p.x, p.y + 0.45, p.z);
  });
  if (!r) return null;
  const a = ANOMALY_BY_ID.get(id);
  return (
    <Billboard ref={ref}>
      <Text fontSize={0.17} color={a ? ANOMALY_COLOR : '#ffffff'} outlineWidth={0.012} outlineColor="#05070f">
        {`#${r.id} ${r.nom} · ${r.annee}${a ? '  [ANOMALIE]' : ''}`}
      </Text>
    </Billboard>
  );
}

/* ---------- Scanner + faisceau laser ---------- */
function Scanner({ posMap, targetId }) {
  const head = useRef();
  const beam = useRef();
  const dot = useRef();
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const isAnom = targetId != null && ANOMALY_BY_ID.has(targetId);

  useFrame((state, dt) => {
    head.current.rotation.y += dt * 1.5;
    const p = targetId != null ? posMap.get(targetId) : null;
    beam.current.visible = dot.current.visible = !!p;
    if (!p) return;
    dir.subVectors(p, EMITTER);
    const len = dir.length();
    beam.current.position.copy(EMITTER).addScaledVector(dir, 0.5);
    beam.current.scale.set(1, len, 1);
    beam.current.quaternion.setFromUnitVectors(up, dir.normalize());
    dot.current.position.copy(p);
    dot.current.scale.setScalar(1 + 0.25 * Math.sin(state.clock.elapsedTime * 10));
  });

  return (
    <>
      <group ref={head} position={EMITTER}>
        <mesh>
          <octahedronGeometry args={[0.32]} />
          <meshBasicMaterial color={CYAN} wireframe toneMapped={false} fog={false} />
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.55, 0.02, 8, 48]} />
          <meshBasicMaterial color={CYAN} toneMapped={false} fog={false} />
        </mesh>
      </group>
      <mesh ref={beam}>
        <cylinderGeometry args={[0.03, 0.03, 1, 8, 1, true]} />
        <meshBasicMaterial color={isAnom ? ANOMALY_COLOR : CYAN} transparent opacity={0.9} toneMapped={false} fog={false} />
      </mesh>
      <mesh ref={dot}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshBasicMaterial color={isAnom ? ANOMALY_COLOR : CYAN} transparent opacity={0.3} toneMapped={false} fog={false} depthWrite={false} />
      </mesh>
    </>
  );
}

/* ---------- Monolithe : registre des décisions ---------- */
function Monolith({ journal, integrity, raised }) {
  const g = useRef();
  const last = journal.at(-1);
  useLayoutEffect(() => { g.current.position.y = -5; }, []);
  // le monolithe surgit du sol à l'étape Journal
  useFrame((_, dt) => { g.current.position.y += ((raised ? 0 : -5) - g.current.position.y) * (1 - Math.exp(-dt * 2.5)); });
  const motif = last ? (last.motif.length > 70 ? `${last.motif.slice(0, 70)}…` : last.motif) : '';
  return (
    <group ref={g} position-z={-9.6}>
      <mesh position-y={2}>
        <boxGeometry args={[4.6, 3, 0.2]} />
        <meshBasicMaterial color="#0b1020" fog={false} />
        <Edges color={GOLD} />
      </mesh>
      <Text position={[0, 4.35, 0]} fontSize={0.34} letterSpacing={0.06} color={GOLD}>OBSERVATOIRE DES ARCHIVES</Text>
      <Text position={[0, 3.9, 0]} fontSize={0.16} letterSpacing={0.2} color="#9aa4b8">MUSÉE DES RÉUSSITES · 2006–2046</Text>
      <Text position={[0, 3.2, 0.12]} fontSize={0.15} letterSpacing={0.15} color={GOLD}>REGISTRE DES DÉCISIONS</Text>
      {last ? (
        <>
          <Text position={[0, 2.75, 0.12]} fontSize={0.26} color={last.decision === 'acceptee' ? '#4ade80' : '#ffb454'}>
            {last.decision === 'acceptee' ? 'CORRECTION ACCEPTÉE' : 'ANOMALIE À VÉRIFIER'}
          </Text>
          <Text position={[0, 2.3, 0.12]} fontSize={0.15} color="#e8edf7" maxWidth={4.1} textAlign="center">{`« ${motif} »`}</Text>
          <Text position={[0, 1.75, 0.12]} fontSize={0.22} color={GOLD}>{`${last.resultatInitial}  »  ${last.resultatCorrige}`}</Text>
          <Text position={[0, 1.35, 0.12]} fontSize={0.1} color={CYAN}>
            {`données ${last.empreinteDonnees.slice(0, 16)}… · décision ${last.hash.slice(0, 16)}…`}
          </Text>
          <Text position={[0, 0.95, 0.12]} fontSize={0.13} color={integrity ? '#4ade80' : ANOMALY_COLOR}>
            {integrity ? `CHAÎNE SHA-256 VALIDE · ${journal.length} DÉCISION(S)` : 'JOURNAL ALTÉRÉ'}
          </Text>
        </>
      ) : (
        <Text position={[0, 2.1, 0.12]} fontSize={0.2} color="#9aa4b8">AUCUNE DÉCISION ENREGISTRÉE</Text>
      )}
    </group>
  );
}

/* ---------- La salle ---------- */
export default function Observatory(props) {
  const { camera } = useThree();
  const root = useRef();
  const look = useRef(null);
  const posMap = useMemo(() => new Map(), []);
  const [hoveredId, setHoveredId] = useState(null);

  const step = useDD(s => s.step);
  const corrected = useDD(showsCorrected);
  const selectedId = useDD(s => s.selectedId);
  const scanId = useDD(s => s.scanId);
  const journal = useDD(s => s.journal);
  const integrity = useDD(s => s.integrity);

  const ranking = corrected ? AUDIT.after : AUDIT.before;
  const columns = AUDIT.before.map(b => {
    const idx = ranking.findIndex(e => e.domaine === b.domaine);
    return { domaine: b.domaine, slot: idx === -1 ? 5 : idx, count: idx === -1 ? 0 : ranking[idx].count, excluded: idx === -1, leader: idx === 0 };
  });

  useEffect(() => {
    console.info('[DataDetective] Observatoire monté');
    return () => { document.body.style.cursor = ''; };
  }, []);

  // Rig caméra : glisse en douceur vers le plan de l'étape + léger parallaxe souris
  useFrame((state, dt) => {
    const s = dd.get();
    if (!s.inRoom || s.flash) return;
    const pose = POSES[s.step];
    root.current.getWorldPosition(V_O);
    V_P.set(...pose.pos).add(V_O);
    V_P.x += state.pointer.x * 0.35;
    V_P.y += state.pointer.y * 0.2;
    V_L.set(...pose.look).add(V_O);
    if (!look.current) look.current = V_O.clone().add(new THREE.Vector3(0, 1.5, 0));
    const k = 1 - Math.exp(-dt * 2.2);
    camera.position.lerp(V_P, k);
    look.current.lerp(V_L, k);
    camera.lookAt(look.current);
  });

  return (
    <group ref={root} {...props}>
      {/* Dôme, sol et étoiles */}
      <mesh>
        <sphereGeometry args={[12, 32, 16]} />
        <meshBasicMaterial color="#05070f" side={THREE.BackSide} fog={false} />
      </mesh>
      <Stars radius={8} depth={3} count={700} factor={2.5} fade speed={0.6} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
        <circleGeometry args={[11.9, 64]} />
        <meshBasicMaterial color="#070b16" fog={false} />
      </mesh>
      <gridHelper args={[24, 24, '#1d4d66', '#0f2233']} position-y={0.005} />
      <mesh position-y={0.08}>
        <cylinderGeometry args={[5.9, 5.9, 0.16, 64]} />
        <meshBasicMaterial color="#0b1530" fog={false} />
      </mesh>
      <mesh position-y={0.17} rotation-x={Math.PI / 2}>
        <torusGeometry args={[5.9, 0.03, 8, 96]} />
        <meshBasicMaterial color={CYAN} toneMapped={false} fog={false} />
      </mesh>

      {/* Podium holographique */}
      {columns.map(c => <Column key={c.domaine} {...c} />)}

      {/* Règle de calcul flottante */}
      {(step === 1 || step === 2) && (
        <Billboard position={[0, 6.1, 0]}>
          <Text fontSize={0.24} color={CYAN} outlineWidth={0.01} outlineColor="#05070f">score(domaine) = COUNT(*) GROUP BY domaine</Text>
        </Billboard>
      )}

      {/* Données en orbite + scanner */}
      <DataNodes posMap={posMap} reveal={step >= 1} corrected={corrected}
        selectedId={selectedId} scanId={scanId} hoveredId={hoveredId} setHoveredId={setHoveredId} />
      {hoveredId != null && <HoverLabel posMap={posMap} id={hoveredId} />}
      <Scanner posMap={posMap} targetId={scanId ?? selectedId} />

      {/* Cage de quarantaine */}
      <group position={QUAR}>
        <mesh>
          <boxGeometry args={[1.6, 1.6, 1.6]} />
          <meshBasicMaterial color={ANOMALY_COLOR} wireframe transparent opacity={corrected ? 0.9 : 0.25} toneMapped={false} fog={false} />
        </mesh>
        <Billboard position-y={1.15}>
          <Text fontSize={0.2} color={ANOMALY_COLOR}>{corrected ? `QUARANTAINE · ${AUDIT.anomalies.length}` : 'QUARANTAINE'}</Text>
        </Billboard>
      </group>

      <Monolith journal={journal} integrity={integrity} raised={step === 4} />
    </group>
  );
}
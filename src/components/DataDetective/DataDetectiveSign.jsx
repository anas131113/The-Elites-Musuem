import { Component, Suspense, useState, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { useScene } from '../../context/SceneContext';
import { AUDIT, dd, useDD, isAccepted } from './store.js';
import Observatory from './Observatory';

const INK = '#0b1020';
const GOLD = '#f5c451';
const CYAN = '#46e6ff';
const ROOM_X = 400;        // l'Observatoire est construit loin du couloir, hors champ
const FLASH_MS = 320;
let autoEnterClaimed = false; // lien jury #data-detective : une seule borne s'en charge

// Filet de sécurité : si la salle plante, on affiche l'erreur et on ramène la caméra au couloir
class RoomBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) {
    console.error('[DataDetective] Observatoire :', error);
    dd.set({ roomError: String(error?.message || error) });
    setTimeout(() => window.dispatchEvent(new CustomEvent('dd:exit')), 50);
  }
  render() { return this.state.failed ? null : this.props.children; }
}

// Portail de l'Observatoire, suspendu dans le couloir.
// Clic → vol caméra vers la borne + scan → flash → téléportation dans la salle 3D.
// 'dd:exit' (HUD / Échap) → flash → retour exact à la position d'origine dans le couloir.
export default function DataDetectiveSign({ setCameraOverride, ...props }) {
  const { camera } = useThree();
  const { hasEntered } = useScene();
  const signRef = useRef();
  const scanRef = useRef();
  const saved = useRef(null);
  const busy = useRef(false);

  const [active, setActive] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [scanning, setScanning] = useState(false);
  const accepted = useDD(isAccepted);
  const hasDecision = useDD(s => s.journal.length > 0);
  const signY = props.position?.[1] ?? 0;

  const flyCamera = (toPos, toQuat, duration, onComplete) => {
    const fromQuat = camera.quaternion.clone();
    const p = { t: 0 };
    gsap.killTweensOf(camera.position);
    gsap.to(camera.position, { x: toPos.x, y: toPos.y, z: toPos.z, duration, ease: 'power3.inOut' });
    gsap.to(p, {
      t: 1, duration, ease: 'power3.inOut',
      onUpdate: () => camera.quaternion.slerpQuaternions(fromQuat, toQuat, p.t),
      onComplete,
    });
  };

  const enter = () => {
    if (busy.current || saved.current || dd.get().inRoom) return;
    busy.current = true;
    setHovered(false);
    setCameraOverride?.(true); // le couloir arrête de piloter la caméra
    saved.current = { pos: camera.position.clone(), quat: camera.quaternion.clone() };

    const target = signRef.current.getWorldPosition(new THREE.Vector3());
    const toPos = target.clone().add(new THREE.Vector3(0, -0.12, 1.9));
    const toQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(toPos, target, camera.up));

    setScanning(true);
    flyCamera(toPos, toQuat, 1.1, () => {
      gsap.fromTo(scanRef.current.position, { y: 0.5 }, {
        y: -0.5, duration: 0.4, ease: 'none',
        onComplete: () => {
          dd.set({ flash: true });
          setTimeout(() => {
            // origine monde de la salle = borne + décalage
            const origin = target.clone().add(new THREE.Vector3(ROOM_X, -signY, 0));
            camera.position.copy(origin).add(new THREE.Vector3(0, 3.2, 10.5));
            camera.lookAt(origin.x, origin.y + 1.5, origin.z);
            console.info('[DataDetective] téléportation vers', origin.toArray().map(v => v.toFixed(1)));
            setActive(true);
            setScanning(false);
            dd.set({ inRoom: true, flash: false, step: 0, corrected: false, selectedId: null, scanId: null, scanning: false });
            busy.current = false;
          }, FLASH_MS);
        },
      });
    });
  };

  const exit = () => {
    if (!saved.current || busy.current) return; // pas notre borne
    busy.current = true;
    dd.set({ flash: true });
    setTimeout(() => {
      dd.set({ inRoom: false });
      setActive(false);
      camera.position.copy(saved.current.pos);
      camera.quaternion.copy(saved.current.quat);
      saved.current = null;
      busy.current = false;
      setCameraOverride?.(false); // on rend la caméra au couloir
      dd.set({ flash: false });
    }, FLASH_MS);
  };

  // MUSÉE : porte LA FRISE DU TEMPS / carte / menu ★ → même entrée que le clic (la borne la plus proche)
  useEffect(() => {
    const offer = e => e.detail.push({ dist: camera.position.distanceTo(signRef.current.getWorldPosition(new THREE.Vector3())), enter });
    window.addEventListener('dd:offer', offer);
    return () => window.removeEventListener('dd:offer', offer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.addEventListener('dd:exit', exit);
    return () => window.removeEventListener('dd:exit', exit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lien direct jury : entrée automatique après l'ouverture des portes du musée
  useEffect(() => {
    if (!hasEntered || !dd.get().autoEnter || autoEnterClaimed) return;
    const t = setTimeout(() => {
      if (autoEnterClaimed) return;
      autoEnterClaimed = true; // réservé ici (et pas avant) pour survivre au double effet de StrictMode
      enter();
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasEntered]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => { document.body.style.cursor = ''; };
  }, [hovered]);

  const leader = (accepted ? AUDIT.after : AUDIT.before)[0];
  const status = scanning ? 'OUVERTURE DU PORTAIL…'
    : accepted ? 'DONNÉES CORRIGÉES' : hasDecision ? 'ANOMALIE À VÉRIFIER' : 'NON VÉRIFIÉ';
  const statusColor = scanning ? CYAN : accepted ? '#4ade80' : hasDecision ? '#ffb454' : '#9aa4b8';
  const glow = hovered || scanning;

  return (
    <group {...props}>
      <group
        ref={signRef}
        onClick={e => { e.stopPropagation(); enter(); }}
        onPointerOver={e => { e.stopPropagation(); if (!saved.current) setHovered(true); }}
        onPointerOut={() => setHovered(false)}
      >
        <mesh position={[0, 0, -0.03]} visible={glow}>
          <planeGeometry args={[2.3, 1.3]} />
          <meshBasicMaterial color={CYAN} transparent opacity={0.18} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.01]}>
          <planeGeometry args={[2.06, 1.06]} />
          <meshBasicMaterial color={glow ? CYAN : GOLD} toneMapped={false} />
        </mesh>
        <mesh>
          <planeGeometry args={[2, 1]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        <mesh ref={scanRef} position={[0, 0.5, 0.02]} visible={scanning}>
          <planeGeometry args={[2, 0.025]} />
          <meshBasicMaterial color={CYAN} transparent opacity={0.9} toneMapped={false} />
        </mesh>

        <Text position={[0, 0.37, 0.01]} fontSize={0.065} letterSpacing={0.12} color={GOLD} anchorX="center">
          OBSERVATOIRE DES ARCHIVES · 2006–2046
        </Text>
        <Text position={[0, 0.2, 0.01]} fontSize={0.085} color="#c9d2e3" anchorX="center">
          Domaine le plus innovant
        </Text>
        <Text position={[0, 0.0, 0.01]} fontSize={0.2} color="#ffffff" anchorX="center">
          {`${leader.domaine.toUpperCase()} — ${leader.count}`}
        </Text>
        <Text position={[0, -0.2, 0.01]} fontSize={0.065} letterSpacing={0.08} color={statusColor} anchorX="center">
          {status}
        </Text>
        <Text position={[0, -0.37, 0.01]} fontSize={0.06} letterSpacing={0.1} color={glow ? CYAN : '#9aa4b8'} anchorX="center">
          DATA DETECTIVE · CLIQUEZ POUR ENTRER
        </Text>
      </group>

      {/* La salle n'est montée que pendant la visite */}
      {active && (
        <RoomBoundary>
          <Suspense fallback={null}>
            <Observatory position={[ROOM_X, -signY, 0]} />
          </Suspense>
        </RoomBoundary>
      )}
    </group>
  );
}
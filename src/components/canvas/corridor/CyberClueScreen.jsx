import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, Text } from '@react-three/drei';
import * as THREE from 'three';
import { Solid } from '../future/Architecture';
import { palette, signageFont } from '../future/materials';
import { inkMaterial } from '../nightMode';
import { ROOM_COLORS } from '../../../config/theme2046';

/**
 * Cyber Escape clue: a framed picture on the wall just before the SALLE CYBER
 * door (Grand Gallery style). It always shows the keypad code 1337.
 * Click = it comes off the wall and expands in front of the camera (like the
 * museum's old inspectable frames), with the message; click again or Esc =
 * back on the wall. The message is DOM text: the 3D fonts have no emoji.
 */
const ACCENT = ROOM_COLORS.escape;
const BRASS = '#c9a465';

const tmpDir = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpTilt = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();
const tmpScale = new THREE.Vector3();

const CyberClueScreen = ({ position, rotation, setCameraOverride }) => {
    const group = useRef();
    const { camera, viewport } = useThree();
    const [hovered, setHovered] = useState(false);
    const [open, setOpen] = useState(false);
    const home = useRef({ pos: new THREE.Vector3(...position), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)) });

    const toggle = (next) => {
        setOpen(next);
        setCameraOverride?.(next); // camera holds still while the frame is expanded
        window.dispatchEvent(new CustomEvent('inspectChange', { detail: next }));
    };

    // Esc closes; leaving the scene while open releases the camera
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') toggle(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);
    useEffect(() => () => {
        if (open) { setCameraOverride?.(false); window.dispatchEvent(new CustomEvent('inspectChange', { detail: false })); }
    }, [open, setCameraOverride]);

    useEffect(() => {
        document.body.style.cursor = hovered ? 'pointer' : 'auto';
    }, [hovered]);

    useFrame((state, delta) => {
        if (!group.current) return;
        if (open) {
            camera.getWorldDirection(tmpDir);
            const distance = Math.min(2.6, Math.max(1.4, 1.2 + Math.max(0, 1.8 - viewport.aspect) * 1.5));
            tmpPos.copy(camera.position).add(tmpDir.multiplyScalar(distance));
            tmpEuler.set(-state.pointer.y * 0.25, state.pointer.x * 0.25, 0);
            tmpQuat.copy(camera.quaternion).multiply(tmpTilt.setFromEuler(tmpEuler));
            tmpScale.setScalar(1.15);
        } else {
            tmpPos.copy(home.current.pos);
            tmpQuat.copy(home.current.quat);
            tmpScale.setScalar(1);
        }
        const k = Math.min(1, delta * 6);
        group.current.position.lerp(tmpPos, k);
        group.current.quaternion.slerp(tmpQuat, k);
        group.current.scale.lerp(tmpScale, k);
    });

    return (
        <group ref={group} position={position} rotation={rotation}>
            <group
                onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
                onPointerOut={() => setHovered(false)}
                onClick={(e) => { e.stopPropagation(); setHovered(false); toggle(!open); }}
            >
                <Solid at={[0, 0, 0]} size={[1.0, 1.2, 0.07]} color={BRASS} bevel surface="metal" />
                <Solid at={[0, 0, 0.04]} size={[0.84, 1.04, 0.02]} color={palette.navy} />
                <Solid at={[0, -0.34, 0.055]} size={[0.6, 0.016, 0.01]} color={ACCENT} />
            </group>
            <Text font={signageFont} position={[0, 0.34, 0.06]} fontSize={0.055} material={inkMaterial(palette.white)} anchorX="center" anchorY="middle">
                SALLE CYBER
            </Text>
            <Text font={signageFont} position={[0, 0.25, 0.06]} fontSize={0.038} material={inkMaterial(ACCENT)} anchorX="center" anchorY="middle">
                CODE DE LA PORTE
            </Text>
            <Text font={signageFont} position={[0, -0.02, 0.06]} fontSize={0.24} material={inkMaterial(ACCENT)} anchorX="center" anchorY="middle" letterSpacing={0.06}>
                1337
            </Text>
            <Text font={signageFont} position={[0, -0.44, 0.06]} fontSize={0.03} material={inkMaterial(palette.silver)} anchorX="center" anchorY="middle">
                {open ? 'CLIQUER OU ÉCHAP POUR FERMER' : 'CLIQUER POUR AGRANDIR'}
            </Text>
            {(open || hovered) && (
                <Html position={[0, -0.74, 0.08]} transform distanceFactor={0.9} center pointerEvents="none" zIndexRange={[50, 0]}>
                    <div role="status" style={{
                        width: 260, padding: '8px 10px', textAlign: 'center', color: '#fff4dc',
                        font: '600 13px/1.35 system-ui, sans-serif', background: 'rgba(35,32,62,0.92)',
                        border: `1px solid ${ACCENT}`, borderRadius: 6,
                    }}>
                        Vous avez l&apos;air d&apos;un passionné de cyber… 👀<br />
                        Voici le code de déverrouillage : <strong style={{ color: ACCENT }}>1337</strong>
                    </div>
                </Html>
            )}
        </group>
    );
};

export default CyberClueScreen;

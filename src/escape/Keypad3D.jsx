import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { THEME_2046, ROOM_COLORS, prefersReducedMotion } from '../config/theme2046';
import { inkMaterial } from '../components/canvas/nightMode';
import { inkText } from '../components/canvas/neon';
import { useAudio } from '../context/AudioManager';
import { announce } from './escapeStore';

/**
 * Floating 3D keypad next to the SALLE CYBER door.
 * Mouse: hover highlights, click presses. Keyboard: digits, Backspace,
 * Enter = OK, Esc = close. The code is NOT secret (it is written on a frame
 * in the corridor), so checking it here on the client is fine.
 * Fonts have no ✱ / ⌫ / ✓ glyphs: screen shows *, buttons say EFF / OK.
 */
const CORAL = ROOM_COLORS.escape;
const TEAL = THEME_2046.escape.success;
const P = THEME_2046.palette;
const FONT = '/fonts/CabinSketch-Bold.ttf';
const CODE = THEME_2046.escape.keypadCode;
const MAX = CODE.length;

const BW = 0.16, BH = 0.12, GAP = 0.035, DEPTH = 0.035;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'EFF', '0', 'OK'];

const boxGeo = new THREE.BoxGeometry(BW, BH, DEPTH);
const boxEdges = new THREE.EdgesGeometry(boxGeo);
const lineMats = {};
const lineMat = (color) => {
    if (!lineMats[color]) {
        lineMats[color] = new THREE.LineBasicMaterial({ color, toneMapped: false });
        lineMats[color].defines = { NO_NIGHT_2046: '' };
    }
    return lineMats[color];
};

const KeyButton = ({ label, position, color, hovered, onHover, onPress }) => {
    const ref = useRef();
    const press = () => {
        if (ref.current && !prefersReducedMotion()) {
            gsap.fromTo(ref.current.position, { z: -0.02 }, { z: 0, duration: 0.18, ease: 'power2.out' });
        }
        onPress(label);
    };
    return (
        <group position={position}>
            <group ref={ref}>
                <mesh
                    geometry={boxGeo}
                    material={hovered ? inkMaterial(color, { opacity: 0.28 }) : inkMaterial(P.bg)}
                    onPointerEnter={(e) => { e.stopPropagation(); onHover(label); document.body.style.cursor = 'pointer'; }}
                    onPointerLeave={(e) => { e.stopPropagation(); onHover(null); document.body.style.cursor = 'auto'; }}
                    onClick={(e) => { e.stopPropagation(); press(); }}
                />
                <lineSegments geometry={boxEdges} material={lineMat(color)} />
                <Text font={FONT} fontSize={label.length > 1 ? 0.045 : 0.065} {...inkText(P.text)} anchorX="center" anchorY="middle" position={[0, 0, DEPTH / 2 + 0.002]}>
                    {label}
                </Text>
            </group>
        </group>
    );
};

const Keypad3D = ({ onCorrect, onSuccess, onClose, ...groupProps }) => {
    const groupRef = useRef();
    const { play } = useAudio();
    const [digits, setDigits] = useState('');
    const [status, setStatus] = useState('idle'); // idle | error | ok
    const [hovered, setHovered] = useState(null);
    const busy = status !== 'idle';
    const color = status === 'ok' ? TEAL : CORAL;

    const submit = useCallback(() => {
        if (busy) return;
        const reduced = prefersReducedMotion();
        if (digits === CODE) {
            setStatus('ok');
            onCorrect?.();
            play('escape_unlock', { volume: 0.6 });
            announce('Accès autorisé. La Salle Cyber est déverrouillée.');
            const finish = () => onSuccess?.();
            if (reduced || !groupRef.current) { setTimeout(finish, 600); return; }
            gsap.to(groupRef.current.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.45, delay: 0.9, ease: 'power2.in', onComplete: finish });
        } else {
            setStatus('error');
            play('escape_error', { volume: 0.5 });
            announce('Code incorrect.');
            if (!reduced && groupRef.current) {
                gsap.fromTo(groupRef.current.position, { x: groupProps.position?.[0] ?? 0 }, {
                    keyframes: [0.04, -0.04, 0.03, -0.02, 0].map((d) => ({ x: (groupProps.position?.[0] ?? 0) + d })),
                    duration: 0.4,
                });
            }
            setTimeout(() => { setDigits(''); setStatus('idle'); }, 1300);
        }
    }, [busy, digits, onCorrect, onSuccess, play, groupProps.position]);

    const press = useCallback((key) => {
        if (busy) return;
        if (key === 'OK') { submit(); return; }
        play('escape_bip', { volume: 0.4 });
        if (key === 'EFF') setDigits((d) => d.slice(0, -1));
        else setDigits((d) => (d.length < MAX ? d + key : d));
    }, [busy, submit, play]);

    // Keyboard: digits, Backspace, Enter, Esc
    useEffect(() => {
        const onKey = (e) => {
            if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
            else if (e.key === 'Backspace') { press('EFF'); e.preventDefault(); }
            else if (e.key === 'Enter') { press('OK'); e.preventDefault(); }
            else if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [press, onClose]);

    useEffect(() => {
        announce('Clavier de code ouvert. Tapez le code à 4 chiffres puis Entrée. Échap pour fermer.');
        return () => { document.body.style.cursor = 'auto'; };
    }, []);

    const screenText = status === 'error' ? 'CODE INCORRECT'
        : status === 'ok' ? 'ACCÈS AUTORISÉ'
            : (digits ? '*'.repeat(digits.length) : '_ _ _ _');

    const panelW = BW * 3 + GAP * 4;
    const keyPositions = useMemo(() => KEYS.map((_, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        return [(col - 1) * (BW + GAP), -row * (BH + GAP) - 0.05, 0];
    }), []);

    return (
        <group ref={groupRef} {...groupProps}>
            {/* backplate */}
            <mesh material={inkMaterial(P.bg, { opacity: 0.94 })} position={[0, -0.18, -0.03]}>
                <planeGeometry args={[panelW + 0.06, 0.95]} />
            </mesh>
            {/* screen */}
            <group position={[0, 0.17, 0]}>
                <mesh material={inkMaterial(status === 'idle' ? P.dim : color, { opacity: status === 'idle' ? 1 : 0.35 })}>
                    <planeGeometry args={[panelW - 0.02, 0.14]} />
                </mesh>
                <Text font={FONT} fontSize={status === 'idle' ? 0.08 : 0.05} {...inkText(status === 'idle' ? P.text : color)} anchorX="center" anchorY="middle" position={[0, 0, 0.004]} letterSpacing={0.06}>
                    {screenText}
                </Text>
            </group>
            {KEYS.map((k, i) => (
                <KeyButton
                    key={k}
                    label={k}
                    position={keyPositions[i]}
                    color={color}
                    hovered={hovered === k}
                    onHover={setHovered}
                    onPress={press}
                />
            ))}
        </group>
    );
};

export default Keypad3D;

import { useState } from 'react';
import { Html, Text } from '@react-three/drei';
import { Solid } from '../future/Architecture';
import { palette, signageFont } from '../future/materials';
import { inkMaterial } from '../nightMode';
import { ROOM_COLORS } from '../../../config/theme2046';

/**
 * Cyber Escape clue: a framed picture on the wall just before the SALLE CYBER
 * door, in the Grand Gallery style (brass frame, navy canvas). It always shows
 * the keypad code 1337; hover / click adds the message (DOM text: the 3D fonts
 * have no emoji).
 */
const ACCENT = ROOM_COLORS.escape;
const BRASS = '#c9a465';

const CyberClueScreen = (props) => {
    const [hovered, setHovered] = useState(false);
    const [pinned, setPinned] = useState(false);
    return (
        <group {...props}>
            <group
                onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
                onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }}
                onClick={(e) => { e.stopPropagation(); setPinned((p) => !p); }}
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
            {(hovered || pinned) && (
                <Html position={[0, -0.75, 0.08]} transform distanceFactor={0.9} center pointerEvents="none" zIndexRange={[50, 0]}>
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

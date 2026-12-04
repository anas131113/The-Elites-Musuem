import { useState } from 'react';
import { Html, Text } from '@react-three/drei';
import { Solid } from '../future/Architecture';
import { palette, signageFont } from '../future/materials';
import { inkMaterial } from '../nightMode';
import { ROOM_COLORS } from '../../../config/theme2046';

/**
 * Cyber Escape clue (the old picture frame's job in the Grand Gallery look):
 * a wall screen just before the SALLE CYBER door. Hover / click shows the keypad code.
 * The text is DOM (drei Html) because the 3D fonts have no emoji.
 */
const ACCENT = ROOM_COLORS.escape;

const CyberClueScreen = (props) => {
    const [hovered, setHovered] = useState(false);
    const [pinned, setPinned] = useState(false);
    const open = hovered || pinned;
    return (
        <group {...props}>
            <group
                onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
                onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }}
                onClick={(e) => { e.stopPropagation(); setPinned((p) => !p); }}
            >
                <Solid at={[0, 0, -0.03]} size={[1.1, 0.72, 0.06]} color={palette.slate} bevel />
                <Solid at={[0, 0, 0.005]} size={[0.98, 0.6, 0.02]} color={palette.navy} />
                <Solid at={[0, -0.255, 0.02]} size={[0.8, 0.018, 0.01]} color={ACCENT} />
            </group>
            <Text font={signageFont} position={[0, 0.12, 0.03]} fontSize={0.075} material={inkMaterial(palette.white)} anchorX="center" anchorY="middle">
                TERMINAL
            </Text>
            <Text font={signageFont} position={[0, -0.02, 0.03]} fontSize={0.05} material={inkMaterial(ACCENT)} anchorX="center" anchorY="middle">
                {open ? '' : 'ACCÈS SALLE CYBER ▸'}
            </Text>
            {open && (
                <Html position={[0, -0.04, 0.04]} transform distanceFactor={0.9} center pointerEvents="none" zIndexRange={[50, 0]}>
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

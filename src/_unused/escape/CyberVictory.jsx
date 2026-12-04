import { useEffect, useRef } from 'react';
import { Text } from '@react-three/drei';
import gsap from 'gsap';
import { THEME_2046, prefersReducedMotion } from '../config/theme2046';
import { inkText, BRAND_TEXT, LINE_TEXT } from '../components/canvas/neon';
import { useAchievements } from '../context/AchievementsContext';
import { useEscape, elapsedSeconds, formatTime, announce } from './escapeStore';
import { CheckMark } from './CheckMark';

/**
 * Victory banner on the Cyber room's back wall (all 3 doors solved):
 * "MÉMOIRE RESTAURÉE" (drawn check: the fonts have no ✅), final time and
 * hints used. Unlocks "Gardien de la Mémoire" (existing achievement popup).
 * The room lights turn teal in CyberRoom; door checks light up one by one there.
 */
const TEAL = THEME_2046.escape.success;
const FONT = '/fonts/CabinSketch-Bold.ttf';
const BODY_FONT = '/fonts/CabinSketch-Regular.ttf';

const CyberVictory = (props) => {
    const ref = useRef();
    const { unlockAchievement } = useAchievements();
    const state = useEscape((s) => s);
    const time = formatTime(elapsedSeconds(state));
    const hints = Object.values(state.hints).reduce((a, b) => a + b, 0);

    useEffect(() => {
        unlockAchievement?.('gardien_memoire');
        announce(`Mémoire restaurée ! Temps final ${time}, ${hints} indice${hints > 1 ? 's' : ''} utilisé${hints > 1 ? 's' : ''}.`);
        if (ref.current && !prefersReducedMotion()) {
            gsap.from(ref.current.scale, { x: 0.6, y: 0.6, z: 0.6, duration: 0.9, delay: 1.3, ease: 'back.out(1.8)' });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <group ref={ref} {...props}>
            <CheckMark size={0.32} color={TEAL} position={[-1.85, 0.0, 0]} />
            <Text font={FONT} fontSize={0.22} {...inkText(TEAL)} anchorX="center" anchorY="middle" position={[0.15, 0, 0]} letterSpacing={0.05}>
                MÉMOIRE RESTAURÉE
            </Text>
            <Text font={BODY_FONT} fontSize={0.085} {...BRAND_TEXT} anchorX="center" anchorY="top" position={[0, -0.2, 0]}>
                {`Temps final : ${time}  ·  Indices utilisés : ${hints}`}
            </Text>
            <Text font={BODY_FONT} fontSize={0.07} {...LINE_TEXT} anchorX="center" anchorY="top" position={[0, -0.33, 0]}>
                L'invention effacée est de retour dans le couloir du musée.
            </Text>
        </group>
    );
};

export default CyberVictory;

import { Text } from '@react-three/drei';
import { THEME_2046, ROOM_COLORS } from '../../../config/theme2046';
import { inkMaterial } from '../nightMode';
import { BRAND_TEXT, LINE_TEXT, inkText } from '../neon';

/**
 * Museum guide written on the corridor's end walls (replaces the old developer
 * doodles). Hand-drawn spirit: Cabin Sketch, silver-blue lines, ivory titles,
 * room names in their room colour. Sizes: THEME_2046.wallGuide.
 *
 * The sketch fonts have no → / ● / emoji glyphs: the bullets are drawn as
 * small discs, "2006 → 2046" is written "2006 – 2046", icons become words.
 */
const G = THEME_2046.wallGuide;
const TITLE_FONT = '/fonts/CabinSketch-Bold.ttf';
const BODY_FONT = '/fonts/CabinSketch-Regular.ttf';
const STEP = G.fontSize * G.lineHeight; // one body line
const INDENT = 0.13;
const FIRST = -G.titleSize * 1.7;                 // first entry, below the title
const ENTRY = STEP * 2 + G.fontSize * 0.5;        // two lines + a small gap
const entryTop = (i) => FIRST - i * ENTRY;

const Line = ({ children, y, x = 0, style = LINE_TEXT, font = BODY_FONT, size = G.fontSize }) => (
    <Text font={font} fontSize={size} {...style} anchorX="left" anchorY="top" position={[x, y, 0]}>
        {children}
    </Text>
);

// Bullet disc, centred on the first text line
const Dot = ({ color, y }) => (
    <mesh position={[0.035, y - G.fontSize * 0.55, 0]} material={inkMaterial(color)}>
        <circleGeometry args={[0.022, 16]} />
    </mesh>
);

/** Above the corridor door. */
export const GuideWelcome = (props) => (
    <group {...props}>
        <Text font={TITLE_FONT} fontSize={G.titleSize} {...BRAND_TEXT} anchorX="center" anchorY="bottom" position={[0, 0.06, 0]} letterSpacing={0.03}>
            BIENVENUE AU MUSÉE
        </Text>
        <Text font={TITLE_FONT} fontSize={G.titleSize} {...BRAND_TEXT} anchorX="center" anchorY="top" position={[0, 0.04, 0]} letterSpacing={0.03}>
            THE ELITES
        </Text>
        <Text font={BODY_FONT} fontSize={G.fontSize * 0.8} {...LINE_TEXT} anchorX="center" anchorY="top" position={[0, -0.13, 0]}>
            Les réussites de l’Humanité · 2006 – 2046
        </Text>
    </group>
);

const ROOMS = [
    { id: 'chameleon', name: 'Salle des Inventions', desc: 'les objets du futur' },
    { id: 'docagent', name: 'Atelier du Conservateur', desc: 'l’IA qui écrit les cartels' },
    { id: 'detective', name: 'La Frise du Temps', desc: 'peut-on faire confiance au classement ?' },
    { id: 'escape', name: 'Salle Cyber', desc: 'Opération Mémoire Effacée (verrouillée)' },
];

/** Left wall: map of the museum. Origin = top-left corner of the text block. */
export const GuideMap = (props) => {
    return (
        <group {...props}>
            <Line font={TITLE_FONT} size={G.titleSize} style={BRAND_TEXT} y={0}>PLAN DU MUSÉE</Line>
            {ROOMS.map((r, i) => {
                const top = entryTop(i);
                return (
                    <group key={r.id}>
                        <Dot color={ROOM_COLORS[r.id]} y={top} />
                        <Line x={INDENT} y={top} font={TITLE_FONT} style={inkText(ROOM_COLORS[r.id])}>{r.name}</Line>
                        <Line x={INDENT} y={top - STEP}>{r.desc}</Line>
                    </group>
                );
            })}
        </group>
    );
};

const STEPS = [
    ['Faites défiler pour avancer', 'dans le couloir'],
    ['Cliquez sur une porte', 'pour entrer dans une salle'],
    ['Menu : le plan, les salles', 'et vos badges'],
    ['Retrouvez l’invention perdue…', 'si vous l’osez'],
];

/** Right wall: how to visit. Origin = top-left corner of the text block. */
export const GuideVisit = (props) => {
    return (
        <group {...props}>
            <Line font={TITLE_FONT} size={G.titleSize} style={BRAND_TEXT} y={0}>COMMENT VISITER</Line>
            {STEPS.map(([a, b], i) => {
                const top = entryTop(i);
                return (
                    <group key={i}>
                        <Line y={top} font={TITLE_FONT} style={BRAND_TEXT}>{`${i + 1}.`}</Line>
                        <Line x={INDENT} y={top}>{a}</Line>
                        <Line x={INDENT} y={top - STEP}>{b}</Line>
                    </group>
                );
            })}
        </group>
    );
};

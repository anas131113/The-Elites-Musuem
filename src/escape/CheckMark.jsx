import { THEME_2046 } from '../config/theme2046';
import { inkMaterial } from '../components/canvas/nightMode';

const TEAL = THEME_2046.escape.success;

/** Drawn check mark (fonts have no ✓). */
export const CheckMark = ({ color = TEAL, size = 0.25, ...props }) => {
    const m = inkMaterial(color);
    const t = size * 0.14;
    return (
        <group {...props}>
            <mesh material={m} position={[-size * 0.22, -size * 0.08, 0]} rotation={[0, 0, -Math.PI / 4]}>
                <planeGeometry args={[size * 0.45, t]} />
            </mesh>
            <mesh material={m} position={[size * 0.12, size * 0.05, 0]} rotation={[0, 0, Math.PI / 3.2]}>
                <planeGeometry args={[size * 0.8, t]} />
            </mesh>
        </group>
    );
};


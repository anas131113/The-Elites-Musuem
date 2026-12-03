import * as THREE from 'three';
import { inkMaterial } from './nightMode';

/**
 * Thin frame line (left, right, top, optional bottom) in an exact colour:
 * a soft flat "emissive" line, no glow, no Bloom, no animation.
 * Used for the door frames (room colour). Knobs: THEME_2046.doors.
 */
const NeonFrame = ({ width, height, color, intensity = 1, thickness = 0.012, bottom = false, ...groupProps }) => {
    const mat = inkMaterial(color, { intensity, side: THREE.DoubleSide });
    const hw = width / 2, hh = height / 2, w = thickness;
    const bars = [
        [-hw, 0, w, height + w],
        [hw, 0, w, height + w],
        [0, hh, width + w, w],
    ];
    if (bottom) bars.push([0, -hh, width + w, w]);
    return (
        <group {...groupProps}>
            {bars.map(([x, y, bw, bh], i) => (
                <mesh key={i} position={[x, y, 0]} material={mat}>
                    <planeGeometry args={[bw, bh]} />
                </mesh>
            ))}
        </group>
    );
};

export default NeonFrame;

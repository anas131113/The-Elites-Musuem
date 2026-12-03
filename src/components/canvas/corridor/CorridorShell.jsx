import { useMemo } from 'react';
import * as THREE from 'three';
import { THEME_2046 } from '../../../config/theme2046';
import { inkMaterial } from '../nightMode';

/**
 * Museum shell for one corridor segment (2046 night look):
 *  - closure planes behind the walls, under the floor and over the ceiling,
 *    overlapping the next segment, so no gap or hole ever shows the void
 *  - recessed ivory light panels in the ceiling + soft light pools on the floor
 *    (baked light: the scene is unlit, so no real-time lights or shadows)
 * Knobs: THEME_2046.museum. One shared material per kind, few draw calls.
 */
const M = THEME_2046.museum;
const P = THEME_2046.palette;
const OVERLAP = 1.5; // metres added at both ends to hide loop seams

// Radial gradient texture for the light pools (built once, 64 px)
let poolTexture = null;
function getPoolTexture() {
    if (poolTexture) return poolTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    poolTexture = new THREE.CanvasTexture(c);
    return poolTexture;
}

let poolMat = null;
function getPoolMaterial() {
    if (poolMat) return poolMat;
    poolMat = new THREE.MeshBasicMaterial({
        color: P.brand, map: getPoolTexture(), transparent: true, opacity: M.poolOpacity,
        depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    poolMat.defines = { NO_NIGHT_2046: '' };
    return poolMat;
}

export const LightPanel = ({ position, width = M.panelSize[0], depth = M.panelSize[1] }) => {
    const panel = inkMaterial(P.brand, { intensity: M.panelIntensity, side: THREE.DoubleSide });
    const frame = inkMaterial(P.line, { opacity: M.trimOpacity, side: THREE.DoubleSide });
    const fw = 0.04; // recess frame width
    return (
        <group position={position} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={panel} position={[0, 0, 0.004]}>
                <planeGeometry args={[width, depth]} />
            </mesh>
            {/* recess frame: 4 thin bars */}
            {[[0, depth / 2 + fw / 2, width + fw * 2, fw], [0, -depth / 2 - fw / 2, width + fw * 2, fw],
              [width / 2 + fw / 2, 0, fw, depth], [-width / 2 - fw / 2, 0, fw, depth]].map(([x, y, w, h], i) => (
                <mesh key={i} material={frame} position={[x, y, 0.003]}>
                    <planeGeometry args={[w, h]} />
                </mesh>
            ))}
        </group>
    );
};

export const LightPool = ({ position, radius = M.poolRadius }) => (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} material={getPoolMaterial()} renderOrder={2}>
        <planeGeometry args={[radius * 2, radius * 2]} />
    </mesh>
);

const CorridorShell = ({ zStart, length, width = 7, height = 3.5 }) => {
    const closure = inkMaterial(P.bg, { side: THREE.DoubleSide });
    const zEnd = zStart - length;
    const L = length + OVERLAP * 2;
    const zc = zStart - length / 2;
    const hh = height / 2;

    // Panels on a global grid (same positions whatever the segment) → seamless loop
    const panelZs = useMemo(() => {
        const out = [];
        const first = Math.floor(zStart / M.panelSpacing) * M.panelSpacing;
        for (let z = first; z > zEnd; z -= M.panelSpacing) out.push(z);
        return out;
    }, [zStart, zEnd]);

    return (
        <group>
            {/* Closures: just outside the drawn walls / floor / ceiling */}
            <mesh material={closure} position={[-width / 2 - 0.03, 0, zc]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[L, height + 0.2]} />
            </mesh>
            <mesh material={closure} position={[width / 2 + 0.03, 0, zc]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[L, height + 0.2]} />
            </mesh>
            <mesh material={closure} position={[0, hh + 0.03, zc]} rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[width + 0.2, L]} />
            </mesh>
            <mesh material={closure} position={[0, -hh - 0.03, zc]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[width + 0.2, L]} />
            </mesh>

            {/* Ceiling light panels + their light pools on the floor */}
            {panelZs.map((z) => (
                <group key={z}>
                    <LightPanel position={[0, hh - 0.006, z]} />
                    <LightPool position={[0, -hh + 0.009, z]} />
                </group>
            ))}
        </group>
    );
};

/**
 * Baseboard + crown molding outline lines for a wall face (local XY plane,
 * centred). `gaps` = [[xFrom, xTo], …] where the baseboard is interrupted (doors).
 */
export const WallTrim = ({ width, height = 3.5, z = 0.015, baseGaps = [] }) => {
    const mat = inkMaterial(P.line, { opacity: M.trimOpacity, side: THREE.DoubleSide });
    const t = M.trimLine;
    const hh = height / 2;
    // baseboard pieces between gaps
    const pieces = [];
    let x = -width / 2;
    [...baseGaps].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => {
        if (a > x) pieces.push([x, a]);
        x = Math.max(x, b);
    });
    if (x < width / 2) pieces.push([x, width / 2]);
    return (
        <group position={[0, 0, z]}>
            {/* crown molding: two parallel lines under the ceiling */}
            <mesh material={mat} position={[0, hh - M.crownHeight, 0]}><planeGeometry args={[width, t]} /></mesh>
            <mesh material={mat} position={[0, hh - M.crownHeight * 0.45, 0]}><planeGeometry args={[width, t * 0.7]} /></mesh>
            {/* baseboard top line */}
            {pieces.map(([a, b], i) => (
                <mesh key={i} material={mat} position={[(a + b) / 2, -hh + M.baseboardHeight, 0]}>
                    <planeGeometry args={[b - a, t]} />
                </mesh>
            ))}
        </group>
    );
};

export default CorridorShell;

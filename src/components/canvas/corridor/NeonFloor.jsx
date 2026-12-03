import { useMemo } from 'react';
import * as THREE from 'three';
import { THEME_2046 } from '../../../config/theme2046';

/**
 * NeonFloor: transparent overlay just above the drawn corridor floor.
 * Navy tint + thin static grid (fades with distance) + two side strips, all in
 * palette.dim at low opacity so they stay dimmer than the drawings.
 * One draw call per corridor segment, no textures. Knobs: THEME_2046.floor.
 */
const F = THEME_2046.floor;
const P = THEME_2046.palette;

const vertexShader = /* glsl */`
    varying vec3 vWorld;
    void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
    }
`;

const fragmentShader = /* glsl */`
    uniform float uTime;
    uniform vec3 uFloor;
    uniform float uFloorOpacity;
    uniform vec3 uGrid;
    uniform float uSpacing;
    uniform float uLineW;
    uniform float uGridOpacity;
    uniform float uFade;
    uniform vec3 uStrip;
    uniform float uStripX;
    uniform float uStripW;
    varying vec3 vWorld;

    void main() {
        vec2 cell = vec2(vWorld.x, vWorld.z - uTime) / uSpacing; // lines move towards +z (the visitor)
        vec2 d = abs(fract(cell) - 0.5);           // 0.5 on a grid line
        vec2 fw = fwidth(cell);
        vec2 l = smoothstep(vec2(0.5 - uLineW) - fw, vec2(0.5 - uLineW * 0.25), d);
        float dist = distance(vWorld, cameraPosition);
        float fade = 1.0 - smoothstep(uFade * 0.35, uFade, dist);
        float grid = max(l.x, l.y) * uGridOpacity * fade;

        float sx = abs(abs(vWorld.x) - uStripX);
        float sw = fwidth(vWorld.x);
        float strip = 1.0 - smoothstep(uStripW * 0.5, uStripW * 0.5 + sw * 1.5, sx);

        vec3 col = mix(uFloor, uGrid, grid);
        col = mix(col, uStrip, strip);
        float a = max(uFloorOpacity, max(grid, strip));
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
    }
`;

const NeonFloor = ({ width, length, centerZ, y, stripX = 1.65 }) => {
    const uniforms = useMemo(() => ({
        uTime: { value: 0 }, // static grid (no animation)
        uFloor: { value: new THREE.Color(P.bg) },
        uFloorOpacity: { value: F.colorOpacity },
        uGrid: { value: new THREE.Color(P.dim) },
        uSpacing: { value: F.gridSpacing },
        uLineW: { value: F.gridLineWidth },
        uGridOpacity: { value: F.gridOpacity },
        uFade: { value: F.gridFadeDistance },
        uStrip: { value: new THREE.Color(P.dim) },
        uStripX: { value: stripX },
        uStripW: { value: 0.03 },
    }), [stripX]);

    if (length <= 0) return null;

    return (
        <mesh position={[0, y, centerZ]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[width, length]} />
            <shaderMaterial
                vertexShader={vertexShader}
                fragmentShader={fragmentShader}
                uniforms={uniforms}
                transparent
                depthWrite={false}
            />
        </mesh>
    );
};

export default NeonFloor;

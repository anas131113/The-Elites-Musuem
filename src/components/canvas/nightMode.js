import * as THREE from 'three';
import { THEME_2046 } from '../../config/theme2046';

/**
 * NIGHT MODE ("professional museum at night").
 *
 * Patches three's `opaque_fragment` shader chunk ONCE, before any material
 * compiles, so every built-in material (and the reveal materials, troika text…
 * which all extend MeshBasicMaterial) remaps its colour:
 *   bright paper → palette.bg (deep navy),
 *   pencil lines → palette.line (one silver-blue, same everywhere, no gradient).
 * No extra render pass: works on every tier.
 *
 * Coloured accents (room colours, ivory brand text) must keep their colour:
 * they opt out with `defines: { NO_NIGHT_2046: '' }` (see inkMaterial()).
 */
const N = THEME_2046.night;
const P = THEME_2046.palette;

const lin = (hex, k = 1) => {
    const c = new THREE.Color(hex).multiplyScalar(k); // sRGB hex → linear working space
    return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};
const f = (n) => Number(n).toFixed(5);

const NIGHT_GLSL = /* glsl */`
#ifndef NO_NIGHT_2046
{
    vec3 nC = gl_FragColor.rgb;
    float nL = dot(nC, vec3(0.2126, 0.7152, 0.0722));
    float nPaper = smoothstep(${f(N.paperLow)}, ${f(N.paperHigh)}, nL);
    gl_FragColor.rgb = mix(nC, mix(${lin(P.line, N.lineIntensity)}, ${lin(P.bg)}, nPaper), ${f(N.strength)});
}
#endif
`;

const MARK = '/* night-2046 */';

export function installNightMode() {
    if (!N.enabled) return false;
    if (!THREE.ShaderChunk.opaque_fragment.includes(MARK)) {
        THREE.ShaderChunk.opaque_fragment = `${THREE.ShaderChunk.opaque_fragment}\n${MARK}\n${NIGHT_GLSL}`;
    }
    return true;
}

export const NIGHT_ENABLED = installNightMode();

/**
 * Shared flat material that keeps its exact colour (skips the night remap).
 * Use for coloured lines / meshes, or as `material` of a drei <Text>.
 * Cached per colour + options: troika derives one text material per base.
 */
const inkCache = new Map();
export function inkMaterial(color, { opacity = 1, intensity = 1, side = THREE.FrontSide } = {}) {
    const key = `${color}|${opacity}|${intensity}|${side}`;
    if (!inkCache.has(key)) {
        const m = new THREE.MeshBasicMaterial({
            color: new THREE.Color(color).multiplyScalar(intensity),
            transparent: opacity < 1,
            opacity,
            toneMapped: false,
            side,
        });
        m.defines = { NO_NIGHT_2046: '' };
        inkCache.set(key, m);
    }
    return inkCache.get(key);
}

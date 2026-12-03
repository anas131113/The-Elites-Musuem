import { SIMPLEX_3D } from './noise.js';

// Memory orb: noise-displaced icosphere with a fresnel rim.
// uInstability (0..1) drives displacement amplitude, high-frequency tremor
// and flicker; uCharge (0..1) swells and brightens it while absorbing text.

export const orbVertex = /* glsl */ `
${SIMPLEX_3D}
uniform float uTime;
uniform float uInstability;
uniform float uCharge;

varying vec3 vNormalW;
varying vec3 vViewDir;
varying vec3 vLocal;
varying float vNoise;

void main() {
  vec3 p = position;
  float n = snoise(normal * 1.4 + vec3(0.0, uTime * 0.35, uTime * 0.2));
  float n2 = snoise(normal * 4.5 + uTime * 1.6);
  float amp = mix(0.025, 0.12, uInstability);
  p += normal * (n * amp + n2 * amp * 0.45 * uInstability);
  p *= 1.0 + uCharge * 0.12;

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  vLocal = position;
  vNoise = n;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const orbFragment = /* glsl */ `
uniform float uTime;
uniform float uInstability;
uniform float uCharge;
uniform float uFlicker;
uniform float uGlow;  // 0 = nearly extinguished, 1 = fully lit
uniform vec3 uCore;
uniform vec3 uDeep;
uniform vec3 uRim;

varying vec3 vNormalW;
varying vec3 vViewDir;
varying vec3 vLocal;
varying float vNoise;

void main() {
  float facing = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
  float fres = pow(1.0 - facing, 2.2);

  // Slow "memory bands" swirling inside the orb.
  float bands = 0.5 + 0.5 * sin(vLocal.y * 18.0 + vNoise * 6.0 + uTime * 1.5);
  vec3 col = mix(uDeep, uCore, 0.55 + 0.45 * vNoise);
  col += uCore * bands * 0.25;
  col = mix(col, uRim, fres * 0.85);

  float flicker = 1.0 - uFlicker * uInstability;
  col *= (0.85 + uCharge * 1.3) * flicker * mix(0.18, 1.15, uGlow);

  gl_FragColor = vec4(col, clamp(0.55 + fres * 0.45, 0.0, 1.0) * mix(0.55, 1.0, uGlow));
  #include <colorspace_fragment>
}
`;

// Additive radial halo behind the orb (billboarded quad).
export const haloVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float g = pow(max(1.0 - r, 0.0), 3.0);
  gl_FragColor = vec4(uColor * g * uIntensity, 1.0);
  #include <colorspace_fragment>
}
`;

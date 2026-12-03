// Countdown ring drawn analytically on a quad: arc via atan, glow via exp
// falloff, a bright "head" spark, 60 ticks. Rendered additively.

export const ringVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ringFragment = /* glsl */ `
uniform float uProgress; // 1 = full memory, 0 = forgotten
uniform float uTime;
uniform float uOpacity;
uniform float uPulse;    // 0 in reduced motion
uniform vec3 uFull;
uniform vec3 uLow;
uniform vec3 uTrack;
varying vec2 vUv;

const float TAU = 6.28318530718;
const float R = 0.8;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float t = fract(atan(p.x, p.y) / TAU + 1.0); // 0 at top, clockwise

  float dist = abs(r - R);
  float band = 1.0 - smoothstep(0.006, 0.014, dist);
  float glow = exp(-dist * 38.0);
  float filled = 1.0 - smoothstep(uProgress - 0.002, uProgress + 0.002, t);

  vec3 col = mix(uLow, uFull, smoothstep(0.1, 0.6, uProgress));
  float lowPulse = (1.0 - smoothstep(0.0, 0.25, uProgress)) * (0.5 + 0.5 * sin(uTime * 6.0)) * uPulse;

  float headA = uProgress * TAU;
  vec2 head = vec2(sin(headA), cos(headA)) * R;
  float spark = exp(-length(p - head) * 42.0) * step(0.001, uProgress) * (1.0 - step(0.999, uProgress));

  float tickD = min(fract(t * 60.0), 1.0 - fract(t * 60.0));
  float tick = (1.0 - smoothstep(0.03, 0.08, tickD)) * (1.0 - smoothstep(0.0, 0.012, abs(r - 0.9)));

  vec3 c = col * (band * 1.3 + glow * 0.7) * filled * (1.0 + lowPulse);
  c += uTrack * (band * 0.35 + glow * 0.1) * (1.0 - filled);
  c += col * spark * 1.6;
  c += mix(uTrack * 0.6, col * 0.8, filled) * tick;

  gl_FragColor = vec4(c * uOpacity, 1.0);
  #include <colorspace_fragment>
}
`;

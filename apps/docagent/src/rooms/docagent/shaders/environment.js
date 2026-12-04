// Room shell: dark dome, floor with an ember pool of light, floating dust.

export const domeVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const domeFragment = /* glsl */ `
uniform vec3 uBottom;
uniform vec3 uHorizon;
uniform vec3 uTop;
varying vec3 vDir;
void main() {
  float h = vDir.y;
  vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.8, h));
  col = mix(col, uBottom, smoothstep(0.0, -0.4, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export const floorVertex = /* glsl */ `
varying vec2 vXZ;
void main() {
  vXZ = position.xy; // circle geometry lies in XY before rotation
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const floorFragment = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uGlow;
uniform float uGlowIntensity;
uniform float uTime;
uniform float uRadius;
varying vec2 vXZ;
void main() {
  float r = length(vXZ);
  float pool = exp(-r * 1.3) * uGlowIntensity;
  float rings = smoothstep(0.92, 1.0, sin(r * 9.0 - uTime * 0.6)) * exp(-r * 0.6) * 0.06;
  vec3 col = uBase + uGlow * (pool + rings);
  float fade = 1.0 - smoothstep(uRadius * 0.6, uRadius, r);
  gl_FragColor = vec4(col * fade, 1.0);
  #include <colorspace_fragment>
}
`;

export const dustVertex = /* glsl */ `
uniform float uTime;
uniform float uProjScale;
attribute float aSeed;
varying float vAlpha;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.03 + aSeed * 0.05), 4.5);
  p.x += sin(uTime * 0.2 + aSeed * 30.0) * 0.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((0.012 + aSeed * 0.012) * uProjScale / max(-mv.z, 0.05), 0.0, 6.0);
  vAlpha = (0.25 + 0.5 * aSeed) * smoothstep(0.0, 0.6, p.y) * (1.0 - smoothstep(3.8, 4.5, p.y));
}
`;

export const dustFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, r) * vAlpha);
  #include <colorspace_fragment>
}
`;

// Text particles. All motion is computed on the GPU from a handful of uniforms:
// the CPU never rewrites the buffers during an animation.
//
// Stages, applied in this order to the target position (aTarget = `position`):
//   birth      new glyphs condense from a spark cloud (aBirth, uClock)
//   recompose  particles fly from the orb to their slot (uAssemble, staggered by aOrder)
//   forgetting glyphs behind uForgetFront burn at the edge then drift away as ash
//   absorb     everything spirals into the orb (uAbsorb, staggered by aOrder)
//   marks      agents' per-character effects, read from a 1-row texture indexed
//              by aChar (kind in R): 1 flaw shimmer, 2 contradiction blink
//              (the two sides of uConflictMid push apart), 3 highlight wave,
//              4 repaired glow, 5 beacon (key word → bright point).
//              One mark set at a time, timed by uMarkTime / uMarkEnd.
//   uCalm      1 = reduced motion: marks are steady colors, nothing moves

export const particlesVertex = /* glsl */ `
uniform float uTime;        // drift time: stops when time is frozen
uniform float uClock;       // real time, for births
uniform float uForgetFront; // global char index of the forgetting front
uniform float uAshSpan;
uniform float uEdgeWidth;
uniform float uAbsorb;      // 0 → 1
uniform float uAssemble;    // 0 (inside orb) → 1 (in place)
uniform vec3  uOrbCenter;
uniform float uPointSize;   // world units
uniform float uProjScale;   // drawingBufferHeight / (2 tan(fov/2))
uniform float uOpacity;
uniform sampler2D uMarks;
uniform float uMarksSize;
uniform float uMarkTime;
uniform float uMarkEnd;
uniform float uConflictMid; // char index between two contradicting spans
uniform float uCalm;

attribute float aChar;
attribute float aOrder;
attribute vec4  aRand;
attribute float aBirth;

varying float vAlpha;
varying float vEdge;
varying float vAsh;
varying float vMark;

void main() {
  vec3 pos = position;
  float r1 = aRand.x, r2 = aRand.y, r3 = aRand.z, r4 = aRand.w;

  // Idle life: tiny breathing so the text never looks printed.
  pos += vec3(
    sin(uTime * 0.9 + r1 * 6.2831) * 0.004,
    cos(uTime * 0.7 + r2 * 6.2831) * 0.004,
    sin(uTime * 0.5 + r3 * 6.2831) * 0.02
  );

  // Birth: freshly typed glyphs condense from a small spark cloud.
  float born = clamp((uClock - aBirth) / 0.7, 0.0, 1.0);
  float bornE = 1.0 - pow(1.0 - born, 3.0);
  pos += vec3(r1 - 0.5, r2 - 0.5, r3 * 0.6) * 0.4 * (1.0 - bornE);

  // Recompose: from a shell around the orb to the target, along an arc.
  float rc = clamp(uAssemble * 1.6 - aOrder * 0.6, 0.0, 1.0);
  float rcE = rc * rc * (3.0 - 2.0 * rc);
  vec3 dir = normalize(vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) + 1e-4);
  vec3 start = uOrbCenter + dir * 0.3;
  float arc = sin(rc * 3.14159265);
  pos = mix(start, pos, rcE) + vec3(0.0, arc * 0.25 * (0.3 + r4), arc * 0.6 * (0.3 + r1));

  // Forgetting: d > 0 means this glyph has been forgotten for d chars.
  float d = uForgetFront - aChar - r4 * uEdgeWidth;
  float ash = clamp(d / uAshSpan, 0.0, 1.0);
  float ashE = ash * ash;
  float edge = (1.0 - smoothstep(0.0, uEdgeWidth * 1.5, abs(d))) * step(0.5, uForgetFront);
  vec3 drift = vec3(
    (r1 - 0.5) * 0.9 + sin(uTime * 0.6 + r2 * 12.0) * 0.15,
    0.35 + r2 * 0.9,
    (r3 - 0.5) * 0.6 + 0.25
  );
  pos += drift * ashE * 1.6;
  pos += vec3(sin(uTime * 13.0 + r3 * 40.0), cos(uTime * 11.0 + r1 * 40.0), 0.0) * 0.006 * edge;

  // Agent marks.
  float kind = floor(texture2D(uMarks, vec2((aChar + 0.5) / uMarksSize, 0.5)).r * 255.0 + 0.5);
  float mAge = uClock - uMarkTime;
  float mOut = 1.0 - smoothstep(0.0, 0.5, uClock - uMarkEnd);
  float mEnv = mix(smoothstep(0.0, 0.25, mAge), step(0.0, mAge), uCalm) * mOut;
  float live = 1.0 - uCalm;
  float mark = 0.0;
  float grow = 0.0;
  if (kind > 0.5) {
    if (kind < 1.5) {
      // Flaw: restless shimmer.
      mark = mEnv * mix(0.8, 0.55 + 0.45 * sin(uClock * 17.0 + r1 * 30.0), live);
      pos += vec3(sin(uClock * 23.0 + r2 * 50.0), cos(uClock * 19.0 + r3 * 50.0), 0.0) * 0.008 * mEnv * live;
    } else if (kind < 2.5) {
      // Contradiction: blink, and the two sides push each other away.
      mark = mEnv * mix(1.0, 0.25 + 0.75 * smoothstep(-0.25, 0.25, sin(uClock * 8.0)), live);
      float side = sign(aChar - uConflictMid);
      float push = mix(0.05, 0.07 + 0.05 * sin(uClock * 5.0), live);
      pos += vec3(side * push, 0.04 * live * sin(uClock * 7.0 + side), 0.08) * mEnv;
      grow = 0.3 * mEnv;
    } else if (kind < 3.5) {
      // Highlight: a wave crosses the text, then a soft steady glow.
      float w = mAge * 1.3 - aOrder;
      mark = mEnv * mix(0.7, 0.35 + 0.65 * exp(-w * w * 18.0), live);
    } else if (kind < 4.5) {
      // Repaired: bright, then fades back to ink.
      mark = mix(exp(-max(mAge, 0.0) * 1.6), 0.6, uCalm) * mOut;
    } else {
      // Beacon: the key word becomes a bright point of light.
      mark = mEnv * mix(1.2, 1.0 + 0.35 * sin(uClock * 4.0 + aOrder * 9.0), live);
      grow = 1.1 * mEnv;
      pos.z += 0.06 * mEnv;
    }
  }
  vMark = mark;

  // Absorb: staggered spiral into the orb.
  float ab = clamp(uAbsorb * 1.5 - aOrder * 0.5, 0.0, 1.0);
  float abE = ab * ab * (3.0 - 2.0 * ab);
  vec3 rel = pos - uOrbCenter;
  float ang = abE * (2.5 + r1 * 2.0);
  float cs = cos(ang), sn = sin(ang);
  rel = vec3(rel.x * cs - rel.z * sn, rel.y, rel.x * sn + rel.z * cs);
  pos = uOrbCenter + rel * (1.0 - abE);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  float size = uPointSize * (0.75 + r3 * 0.5)
    * mix(1.0, 0.55, ash)
    * (1.0 + edge * 0.7)
    * mix(1.0, 0.35, abE)
    * mix(2.2, 1.0, bornE)
    * (1.0 + mark * 0.45 + grow);
  gl_PointSize = clamp(size * uProjScale / max(-mv.z, 0.05), 0.0, 48.0);

  float alpha = uOpacity * (1.0 - ash) * (1.0 - ash) * bornE;
  alpha *= smoothstep(0.0, 0.06, rc);
  alpha *= 1.0 - smoothstep(0.8, 1.0, abE);
  alpha = min(alpha * (1.0 + mark * 0.6), 1.0);

  vAlpha = alpha;
  vEdge = edge * (1.0 - ash);
  vAsh = ash;
}
`;

export const particlesFragment = /* glsl */ `
uniform vec3 uColorInk;
uniform vec3 uColorEdge;
uniform vec3 uColorAsh;
uniform vec3 uMarkColor;

varying float vAlpha;
varying float vEdge;
varying float vAsh;
varying float vMark;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5 || vAlpha < 0.003) discard;
  float core = pow(smoothstep(0.5, 0.0, r), 1.6);

  vec3 col = mix(uColorInk, uColorEdge, vEdge);
  col = mix(col, uColorAsh, smoothstep(0.0, 0.5, vAsh));
  col *= 1.0 + vEdge * 1.8;
  float m = clamp(vMark, 0.0, 1.0);
  col = mix(col, uMarkColor, m * 0.85) * (1.0 + m * 1.2);

  gl_FragColor = vec4(col, core * vAlpha);
  #include <colorspace_fragment>
}
`;

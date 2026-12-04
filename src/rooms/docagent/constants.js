// Shared constants for the DocAgent room. Everything is in room-local units
// (1 unit ≈ 1 m); the corridor places the room through the `position` prop.

// ─── Palette: night blue + ember yellow ────────────────────────────────────
export const COLORS = {
  night: '#060b1c',
  nightMid: '#0e1a3d',
  nightHigh: '#1c2a58',
  ember: '#ffb347',
  emberHot: '#ff8a2a',
  emberDeep: '#c2410c',
  ivory: '#fbf3e2',
  ash: '#4a5672',
  rimCold: '#bcd3ff',
  alert: '#ff5d5d',
};

// ─── Layout (room-local) ───────────────────────────────────────────────────
export const TABLE = { y: 0.78, radius: 1.15 };
export const ORB_CENTER = [0, 2.62, -0.6];
export const ORB_RADIUS = 0.24;
export const RING_SIZE = 1.05; // plane size; the ring itself sits at 0.8 × half-size

/** The floating sheet (text particles) at rest above the table. */
export const SHEET_HOME = { position: [0, 1.52, 0.1], rotationY: 0 };

export const SIGN = { position: [0, 3.9, -5.4], width: 8.2, text: 'DocAgent remet vos textes au propre.' };

export const STATION_RADIUS = 3.3;
export const STATION_ARC_DEG = 150; // stations spread over this arc, behind the table

/** Text layout, in the sheet's local space. */
export const TEXT_LAYOUT = {
  top: 0.42, // local Y of the first line
  z: 0,
  maxWorldWidth: 2.9,
  fitLines: 6, // the canvas widens until the whole text fits in this many lines
  maxLines: 8, // hard cap (edits may add a line or two)
  fontPx: 64, // big glyphs → dense sampling → readable particle text
  lineHeightPx: 88,
  fontFamily:
    '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Times New Roman", serif',
};

// ─── Quality tiers ─────────────────────────────────────────────────────────
export const QUALITY = {
  high: { maxPoints: 42000, sampleStep: 3, orbDetail: 24, dust: 220 },
  medium: { maxPoints: 30000, sampleStep: 3, orbDetail: 14, dust: 120 },
  low: { maxPoints: 16000, sampleStep: 4, orbDetail: 8, dust: 0 },
};

export const MIN_TEXT_CHARS = 15;
export const MAX_TEXT_CHARS = 600;
export const COUNTER_FROM_CHARS = 450;

// ─── Timings (seconds) ─────────────────────────────────────────────────────
export const TIMINGS = {
  absorb: 1.4, // the text is sucked into the orb
  recompose: 1.5, // golden wave over the cleaned text
  crystallize: 1.0, // the text folds into the orb, which becomes the card
  demoDelay: 0.75, // camera travel before a station demo starts
  demo: 3.0, // duration of a station demo
  guideStep: 4.6, // per station during « Me guider »
  cameraLambda: 3.2, // camera / sheet smoothing (higher = faster)
};

// Agent run: events are replayed with these minimum durations.
export const AGENT_TIMINGS = {
  emerge: 1.0, // the text leaves the orb before the first agent
  minActive: 1.7, // ≥ camera travel to the station
  mark: 1.0, // flaws shimmer / blink before being repaired
  repairGlow: 0.9,
  highlight: 1.4,
  reducedMinActive: 0.9,
  reducedEffect: 0.7,
};

/** Width of the per-character marks texture (≥ MAX_TEXT_CHARS + margin). */
export const MARKS_TEXTURE_SIZE = 1024;

// ─── Example text: what DocAgent must fix ──────────────────────────────────
// Spelling/grammar mistakes, 2029 vs 2031 contradiction, missing surname.
export const EXAMPLE_TEXT =
  'En 2029, Amina a lancer le premier réseau de dessalement solaire a grande echelle. ' +
  "Grace a elle, des millions de personnes on eu accès a l'eau potable. " +
  'Le projet, commencé en 2031, a été financer par quarante pays.';

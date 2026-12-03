/**
 * THE ELITES MUSEUM · 2046 — "professional museum at night".
 * Every colour / strength of the look lives here (3D + 2D UI).
 * Colours are sRGB hex. 3D changes apply after a page reload (shaders are built once).
 * The 2D UI reads these values as CSS variables (applyThemeCssVars, called in main.jsx).
 *
 * prefers-reduced-motion: no rotation / bobbing (hologram), nothing else moves.
 */

// One colour per défi (muted, never neon): door frame line, door sign text,
// map pin / label, ★ menu entry. Keys = DEFI_LINKS keys (src/config/defiLinks.js).
export const ROOM_COLORS = {
    chameleon: '#5EC4B6', // Salle des Inventions — muted teal
    docagent: '#E0B25C',  // Atelier du Conservateur — soft amber
    detective: '#9D8CF0', // La Frise du Temps — soft violet
    escape: '#E5736A',    // Salle Cyber — muted coral red
    logs: '#8FA3BF',      // Admin · Logs — slate blue
};

export const THEME_2046 = {
    palette: {
        bg: '#0A1120',      // background / paper (deep navy)
        line: '#B8C7DA',    // every drawing line (soft silver-blue)
        dim: '#1C2A3F',     // dim details, floor grid
        text: '#E3EAF3',    // UI text
        brand: '#F1E6C8',   // entrance sign, plaques, titles (warm ivory)
    },

    // Night mode: the paper becomes navy, every pencil line becomes `line`.
    night: {
        enabled: true,
        strength: 1.0,        // 0 = original sketch, 1 = full night
        lineIntensity: 0.88,  // < 1 = slightly dimmer, comfortable for long viewing
        paperLow: 0.035,      // luminance treated as "pencil" (below) …
        paperHigh: 0.5,       // … and as "paper" (above)
    },

    floor: {
        colorOpacity: 0.82,   // dark tint over the drawn floor (colour = palette.bg)
        gridOpacity: 0.3,     // grid + side strips use palette.dim
        gridSpacing: 0.8,     // metres between lines
        gridLineWidth: 0.012, // fraction of a cell (thin)
        gridFadeDistance: 26,
    },

    doors: {
        frameLineWidth: 0.012, // metres (≈ 1–2 px at normal viewing distance)
        frameIntensity: 0.95,  // soft emissive (no glow, no Bloom)
    },

    sign: {
        outlineWidth: 0.008,   // subtle ivory outline around the sign text
        outlineOpacity: 0.55,
    },

    // Bloom is off: walls, doodles and text never glow. If turned on (HIGH tier
    // only) keep it very low: ~20 % of the old 0.85 strength.
    bloom: { enabled: false, intensity: 0.17, threshold: 0.95, smoothing: 0.2, radius: 0.5 },

    // Realistic museum shell (corridor + rooms). The scene is unlit (flat
    // materials), so "lights" are baked planes: ceiling panels + floor pools.
    museum: {
        trimOpacity: 0.75,      // baseboard / crown outline lines (palette.line)
        trimLine: 0.008,        // line thickness, metres
        baseboardHeight: 0.15,
        crownHeight: 0.12,
        panelSpacing: 8,        // metres between ceiling light panels
        panelSize: [1.4, 0.55], // width (x), depth (z)
        panelIntensity: 0.5,    // ivory panel brightness (0..1, no glow)
        poolOpacity: 0.07,      // soft light pool on the floor under each panel
        poolRadius: 1.9,
        floorSheen: 0.05,       // faint "glossy" brightening of the floor near pools
        fogNear: 8,             // distance fog (colour = palette.bg)
        fogFar: 42,
    },

    wallGuide: {
        fontSize: 0.085,       // body lines
        titleSize: 0.12,
        lineHeight: 1.45,
    },

    // Atelier du Conservateur (DocAgent room = ROOM_COLORS.docagent amber)
    atelier: {
        maxYear: 2046,          // the museum's inventions end in 2046: later = problem
        washOpacity: 0.05,      // amber ambient (additive)
        stationPulse: 2.4,      // active station pulse speed (off with reduced motion)
        screenPx: [1000, 620],  // DocAgent screen CSS size
        screenWidth: 1.5,       // metres
    },

    // Cyber Escape (Salle Cyber = ROOM_COLORS.escape coral)
    escape: {
        success: '#5EC4B6',      // unlocked / solved / victory (muted teal)
        keypadCode: '1337',      // NOT secret: it is written on a frame in the corridor
        hintPenaltySec: 60,
        fadeMs: 450,             // black fade between corridor and Cyber room
    },

    hologram: {
        color: '#5EC4B6',      // wireframe globe (muted teal)
        turnSeconds: 20,       // one full turn
        bobAmplitude: 0.03,    // metres
        bobSeconds: 4,
        coneOpacity: 0.06,
        lineOpacity: 0.85,
    },

    ui: {
        bgAlpha: 0.9,          // panels: palette.bg at 90 %
        borderAlpha: 0.25,     // thin borders: palette.line at 25 %
        fontTitle: "'Orbitron', 'Inter', sans-serif",
        fontBody: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
    },
};

export const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Exposes the palette to the 2D UI as CSS variables on <html>. */
export function applyThemeCssVars(root = document.documentElement) {
    const p = THEME_2046.palette;
    const u = THEME_2046.ui;
    const vars = {
        '--ui-bg': p.bg,
        '--ui-panel': rgba(p.bg, u.bgAlpha),
        '--ui-text': p.text,
        '--ui-muted': rgba(p.text, 0.72),
        '--ui-line': p.line,
        '--ui-border': rgba(p.line, u.borderAlpha),
        '--ui-dim': p.dim,
        '--ui-brand': p.brand,
        '--font-title': u.fontTitle,
        '--font-body': u.fontBody,
    };
    for (const [id, c] of Object.entries(ROOM_COLORS)) vars[`--room-${id}`] = c;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}

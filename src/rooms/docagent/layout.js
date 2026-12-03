// Room geometry: stations, where the sheet floats, where the camera looks.
// All positions are room-local; CameraRig converts them to world space.

import { SHEET_HOME, STATION_ARC_DEG, STATION_RADIUS } from './constants.js';
import { AGENTS } from './agents/agentDefs.js';

/** One word per station (and its demo sentence, ≤ 6 words). */
const STATION_TEXT = {
  analyste: { word: 'Lit', sentence: 'Elle comprend le texte.' },
  correcteur: { word: 'Corrige', sentence: 'Elle corrige les fautes.' },
  verificateur: { word: 'Vérifie', sentence: 'Elle repère les contradictions.' },
  organisateur: { word: 'Range', sentence: 'Elle range les informations.' },
  redacteur: { word: 'Résume', sentence: 'Elle résume en quelques lignes.' },
};

export const STATIONS = AGENTS.map((agent, i) => {
  const deg = -STATION_ARC_DEG / 2 + (STATION_ARC_DEG / (AGENTS.length - 1)) * i;
  const a = (deg * Math.PI) / 180;
  const x = STATION_RADIUS * Math.sin(a);
  const z = -STATION_RADIUS * Math.cos(a) + 0.35;
  // Unit vector from the station towards the table.
  const len = Math.hypot(x, z) || 1;
  const dx = -x / len;
  const dz = -z / len;
  // In front of the station, slightly low: its word stays visible above.
  const sheet = [x + dx * 1.35, 1.38, z + dz * 1.35];
  return {
    id: agent.id,
    index: i,
    agent,
    color: agent.color,
    ...STATION_TEXT[agent.id],
    position: [x, 0, z],
    sheet: { position: sheet, rotationY: Math.atan2(dx, dz) },
    camera: {
      position: [sheet[0] + dx * 3.05, 1.95, sheet[2] + dz * 3.05],
      target: [sheet[0] - dx * 0.55, 1.58, sheet[2] - dz * 0.55],
    },
  };
});

export const STATION_BY_ID = Object.fromEntries(STATIONS.map((s) => [s.id, s]));

export const CENTER_VIEW = {
  id: 'center',
  sheet: SHEET_HOME,
  camera: { position: [0, 2.55, 6.6], target: [0, 1.62, -0.7] },
};

/** Card view (result): straight on the table, a little closer. */
export const CARD_VIEW = {
  id: 'card',
  sheet: SHEET_HOME,
  camera: { position: [0, 2.1, 4.6], target: [0, 1.75, 0] },
};

/** 'center' | station id → view description. */
export const viewFor = (id) => (id === 'card' ? CARD_VIEW : STATION_BY_ID[id] ?? CENTER_VIEW);

/** Navigation order for ← →: the five stations, then back. */
export const NAV_ORDER = ['center', ...STATIONS.map((s) => s.id)];

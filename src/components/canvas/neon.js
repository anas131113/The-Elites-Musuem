import * as THREE from 'three';
import { THEME_2046 } from '../../config/theme2046';
import { inkMaterial } from './nightMode';

/**
 * Text styles for the 2046 museum (spread on a drei <Text>).
 * The colour comes from a material that skips the night remap, so ivory / room
 * colours stay exact. No glow: plain flat text (+ optional thin outline).
 * Don't pass `color` on the same <Text>: the material carries it.
 */
const P = THEME_2046.palette;

/** Ivory brand text (sign, plaques, titles). */
export const BRAND_TEXT = {
    material: inkMaterial(P.brand, { side: THREE.DoubleSide }),
};

/** Ivory with a subtle outline (entrance sign). */
export const SIGN_TEXT = {
    ...BRAND_TEXT,
    outlineWidth: THEME_2046.sign.outlineWidth,
    outlineColor: P.brand,
    outlineOpacity: THEME_2046.sign.outlineOpacity,
};

/** Text in any palette / room colour. */
export const inkText = (color) => ({
    material: inkMaterial(color, { side: THREE.DoubleSide }),
});

/** Silver-blue line colour (wall guide body text). */
export const LINE_TEXT = inkText(P.line);

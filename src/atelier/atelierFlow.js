import { THEME_2046, prefersReducedMotion } from '../config/theme2046';
import { setEscape } from '../escape/escapeStore';
import { setAtelier, getAtelier } from './atelierStore';

/**
 * Corridor ⇄ Atelier transitions, same pattern as the Cyber room
 * (src/escape/cyberFlow.js). Reuses the shared black fade (EscapeFade).
 */
let exitHandler = null;
let exiting = false;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fadeMs = () => (prefersReducedMotion() ? 0 : THEME_2046.escape.fadeMs);

export async function enterAtelier({ anchorZ, onExit }) {
    exitHandler = onExit;
    setEscape({ fade: true });
    await wait(fadeMs());
    setAtelier({ inRoom: true, view: 'room', anchorZ });
    // AtelierRoom places the camera on mount, then calls atelierReady()
}

export function atelierReady() {
    setEscape({ fade: false });
}

export async function exitAtelier() {
    if (!getAtelier().inRoom || exiting) return;
    exiting = true;
    setEscape({ fade: true });
    await wait(fadeMs());
    setAtelier({ inRoom: false, view: 'room' });
    exitHandler?.();
    exitHandler = null;
    await wait(50);
    setEscape({ fade: false });
    exiting = false;
}

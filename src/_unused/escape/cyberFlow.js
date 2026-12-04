import { THEME_2046, prefersReducedMotion } from '../config/theme2046';
import { setEscape, startEscapeTimer, getEscape } from './escapeStore';

/**
 * Corridor ⇄ Cyber room transitions. The room is built away from the corridor
 * (CyberRoom.jsx); the camera jumps there behind a short black fade.
 * The door that started it gives an onExit callback to restore the corridor.
 */
let exitHandler = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fadeMs = () => (prefersReducedMotion() ? 0 : THEME_2046.escape.fadeMs);

export async function enterCyberRoom({ anchorZ, onExit }) {
    exitHandler = onExit;
    setEscape({ fade: true });
    await wait(fadeMs());
    startEscapeTimer();
    setEscape({ inRoom: true, roomAnchorZ: anchorZ, activePuzzle: null });
    // CyberRoom places the camera on mount, then calls roomReady()
}

export function roomReady() {
    setEscape({ fade: false });
}

let exiting = false;
export async function exitCyberRoom() {
    if (!getEscape().inRoom || exiting) return; // Esc spam / double click: one exit
    exiting = true;
    setEscape({ fade: true });
    await wait(fadeMs());
    setEscape({ inRoom: false, activePuzzle: null });
    exitHandler?.();
    exitHandler = null;
    await wait(50);
    setEscape({ fade: false });
    exiting = false;
}

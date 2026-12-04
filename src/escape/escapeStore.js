import { useSyncExternalStore } from 'react';

/**
 * Cyber Escape: shared client state (tiny external store, no context needed).
 *
 * NO PERSISTENCE: everything lives in memory, so every page load / refresh
 * starts from zero (door locked, keypad code needed, only WEB open, timer and
 * hints reset, no reward). The client never decides if an answer is right:
 * `solved` only mirrors the server's answer; the server keeps the order in a
 * signed run token (escapeApi.js, also memory only).
 */

// Keys saved by the first version: removed once at load, so old browsers start clean too.
const OLD_KEYS = ['elites_cyber_unlocked', 'elites_escape_state', 'elites_escape_solved', 'elites_escape_reward'];
try { OLD_KEYS.forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked: nothing to clean */ }

let state = {
    cyberUnlocked: false,
    keypadOpen: false,
    inRoom: false,          // visitor is inside the 3D Cyber room
    activePuzzle: null,     // 1 | 2 | 3 when a terminal is open
    solved: [],
    hints: { 1: 0, 2: 0, 3: 0 },
    startedAt: null,
    penaltySec: 0,
    finishedAt: null,
    reward: null,           // INV-2039 content from the server, this visit only
};

const listeners = new Set();

export function getEscape() {
    return state;
}

export function setEscape(patch) {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    listeners.forEach((l) => l());
}

export function subscribeEscape(l) {
    listeners.add(l);
    return () => listeners.delete(l);
}

/** React hook: const solved = useEscape(s => s.solved) */
export function useEscape(selector = (s) => s) {
    return useSyncExternalStore(subscribeEscape, () => selector(state), () => selector(state));
}

// ---- Actions ---------------------------------------------------------------

export function unlockCyber() {
    setEscape({ cyberUnlocked: true, keypadOpen: false });
}

export function startEscapeTimer() {
    if (!state.startedAt) setEscape({ startedAt: Date.now() });
}

export function takeHint(puzzle, penaltySec) {
    setEscape((s) => ({
        hints: { ...s.hints, [puzzle]: (s.hints[puzzle] || 0) + 1 },
        penaltySec: s.penaltySec + penaltySec,
    }));
}

/** Apply a server response: { correct, solved, next, reward? } */
export function applyServerResult(res) {
    const patch = { solved: Array.isArray(res.solved) ? res.solved : state.solved };
    if (res.reward) {
        patch.reward = res.reward;
        patch.finishedAt = state.finishedAt || Date.now();
    }
    setEscape(patch);
}

/** Elapsed seconds including hint penalties. */
export function elapsedSeconds(s = state, now = Date.now()) {
    if (!s.startedAt) return 0;
    const end = s.finishedAt || now;
    return Math.max(0, Math.floor((end - s.startedAt) / 1000)) + s.penaltySec;
}

export const formatTime = (sec) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

/** Screen-reader announcement (EscapeAnnouncer renders it in an aria-live region). */
export function announce(message) {
    window.dispatchEvent(new CustomEvent('escape-announce', { detail: message }));
}

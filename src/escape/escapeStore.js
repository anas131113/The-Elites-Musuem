import { useSyncExternalStore } from 'react';

/**
 * Cyber Escape: shared client state (tiny external store, no context needed).
 *
 * The client NEVER decides if a puzzle answer is right: `solved` only mirrors
 * what the server (functions/api/escape/submit.js) answered. It is kept in
 * localStorage for the UI; the server's signed cookie is the truth.
 *
 * localStorage keys:
 *   elites_cyber_unlocked = "true"   keypad code found (code is public: in the museum)
 *   elites_escape_state   = JSON     { solved, hints, startedAt, penaltySec, finishedAt }
 *   elites_escape_solved  = "true"   all 3 puzzles solved (read by AchievementsContext)
 *   elites_escape_reward  = JSON     INV-2039 content returned by the server
 */
const K_UNLOCK = 'elites_cyber_unlocked';
const K_STATE = 'elites_escape_state';
const K_SOLVED = 'elites_escape_solved';
const K_REWARD = 'elites_escape_reward';

const read = (k, fallback) => {
    try {
        const v = localStorage.getItem(k);
        return v === null ? fallback : v;
    } catch {
        return fallback;
    }
};
const write = (k, v) => {
    try { localStorage.setItem(k, v); } catch { /* private mode: keep in memory */ }
};
const readJSON = (k, fallback) => {
    try { return JSON.parse(read(k, 'null')) ?? fallback; } catch { return fallback; }
};

const saved = readJSON(K_STATE, {});

let state = {
    cyberUnlocked: read(K_UNLOCK, '') === 'true',
    keypadOpen: false,
    inRoom: false,          // visitor is inside the 3D Cyber room
    activePuzzle: null,     // 1 | 2 | 3 when a terminal is open
    solved: Array.isArray(saved.solved) ? saved.solved : [],
    hints: saved.hints || { 1: 0, 2: 0, 3: 0 },
    startedAt: saved.startedAt || null,
    penaltySec: saved.penaltySec || 0,
    finishedAt: saved.finishedAt || null,
    reward: readJSON(K_REWARD, null),
};

const listeners = new Set();

function persist() {
    write(K_STATE, JSON.stringify({
        solved: state.solved, hints: state.hints, startedAt: state.startedAt,
        penaltySec: state.penaltySec, finishedAt: state.finishedAt,
    }));
}

export function getEscape() {
    return state;
}

export function setEscape(patch) {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    persist();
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
    write(K_UNLOCK, 'true');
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
        write(K_SOLVED, 'true');
        write(K_REWARD, JSON.stringify(res.reward));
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

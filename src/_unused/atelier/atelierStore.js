import { useSyncExternalStore } from 'react';

/**
 * Atelier du Conservateur (DocAgent room) shared state.
 * inRoom: the visitor is in the 3D Atelier; view: 'room' | 'desk';
 * anchorZ: corridor z of the door (the room is built away from the corridor).
 */
let state = { inRoom: false, view: 'room', anchorZ: 0 };
const listeners = new Set();

export const getAtelier = () => state;
export function setAtelier(patch) {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    listeners.forEach((l) => l());
}
export const subscribeAtelier = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useAtelier = (selector) => useSyncExternalStore(subscribeAtelier, () => selector(state));

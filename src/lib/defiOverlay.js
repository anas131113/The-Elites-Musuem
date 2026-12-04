import { useSyncExternalStore } from 'react';

/**
 * Défi apps shown in a full-screen overlay on top of the museum (no page load):
 * today the DocAgent team's app (Atelier du Conservateur). While one is open
 * the museum's Canvas stops rendering (App.jsx: frameloop "never").
 * Closing dispatches DEFI_OVERLAY_CLOSED so the door that opened it closes
 * and the camera is back in front of it (DoorSection.jsx).
 */
export const DEFI_OVERLAY_CLOSED = 'defi-overlay-closed';

let openId = null;
const listeners = new Set();
const set = (id) => { openId = id; listeners.forEach((l) => l()); };

export const openDefiOverlay = (id) => set(id);

export function closeDefiOverlay() {
    const id = openId;
    set(null);
    window.dispatchEvent(new CustomEvent(DEFI_OVERLAY_CLOSED, { detail: { id } }));
}

export const useDefiOverlay = () =>
    useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => openId, () => openId);

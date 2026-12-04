import { dd } from '../components/DataDetective/store.js';

/**
 * Museum ↔ Data Detective glue (their code: src/components/DataDetective).
 *
 * Their kiosk hangs in every corridor segment; clicking it starts their camera
 * flight + scan + teleport. The LA FRISE DU TEMPS door, the map and the ★ menu
 * start that SAME entry: every mounted kiosk answers 'dd:offer' with its
 * distance to the camera and its own enter(); the nearest one is used.
 */
export function enterDataDetective() {
    if (dd.get().inRoom) return true;
    const offers = [];
    window.dispatchEvent(new CustomEvent('dd:offer', { detail: offers }));
    offers.sort((a, b) => a.dist - b.dist);
    offers[0]?.enter();
    return offers.length > 0;
}

/** Leave their Observatory (their own exit: flash + camera back) if the visitor is in it. */
export function leaveDataDetective() {
    if (dd.get().inRoom) window.dispatchEvent(new CustomEvent('dd:exit'));
}

/** Camera owned by someone else (door animation, keypad, inspected frame…): set by useInfiniteCamera. */
export const museumCamera = { overridden: false };

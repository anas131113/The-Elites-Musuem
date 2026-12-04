import { DEFI_LINKS, ROOM_TO_DEFI } from '../config/defiLinks';
import { openDefiOverlay } from './defiOverlay';
import { enterDataDetective, leaveDataDetective } from './dataDetectiveBridge';
import { goToCyberDoor } from './cyberDoorBridge';

export const DEFI_NOTICE_EVENT = 'defi-notice';

/** The link entry for a défi id ('escape') or a room id ('contact'). */
export const getDefiLink = (id) => DEFI_LINKS[id] || DEFI_LINKS[ROOM_TO_DEFI[id]] || null;

export const hasDefiUrl = (id) => Boolean(getDefiLink(id)?.url);

/**
 * Open a défi: Data Detective's kiosk entry (`kiosk: true`), the museum's
 * overlay (`overlay: true`, no page load), or
 * the same tab when its URL is set; otherwise show the "Salle en préparation"
 * notice. Returns true when it opens something.
 */
export function goToDefi(id) {
    const link = getDefiLink(id);
    if (link?.kiosk) {
        if (enterDataDetective()) return true;
    } else {
        leaveDataDetective(); // from inside the Observatory (map / ★ menu): leave it first
    }
    if (link?.door) {
        if (goToCyberDoor()) return true; // SALLE CYBER: to the locked door (keypad), never past it
    }
    if (link?.overlay) {
        openDefiOverlay(DEFI_LINKS[id] ? id : ROOM_TO_DEFI[id]);
        return true;
    }
    if (link?.url) {
        window.location.assign(link.url);
        return true;
    }
    window.dispatchEvent(new CustomEvent(DEFI_NOTICE_EVENT, { detail: { room: link?.room || '' } }));
    return false;
}

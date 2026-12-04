import { DEFI_LINKS, ROOM_TO_DEFI } from '../config/defiLinks';
import { openDefiOverlay } from './defiOverlay';

export const DEFI_NOTICE_EVENT = 'defi-notice';

/** The link entry for a défi id ('escape') or a room id ('contact'). */
export const getDefiLink = (id) => DEFI_LINKS[id] || DEFI_LINKS[ROOM_TO_DEFI[id]] || null;

export const hasDefiUrl = (id) => Boolean(getDefiLink(id)?.url);

/**
 * Open a défi: in the museum's overlay (`overlay: true`, no page load), or in
 * the same tab when its URL is set; otherwise show the "Salle en préparation"
 * notice. Returns true when it opens something.
 */
export function goToDefi(id) {
    const link = getDefiLink(id);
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

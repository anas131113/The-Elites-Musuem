import { DEFI_LINKS, ROOM_TO_DEFI } from '../config/defiLinks';

export const DEFI_NOTICE_EVENT = 'defi-notice';
/** Opens a défi built into the museum (detail: { id }); handled in the 3D scene. */
export const DEFI_OPEN_ROOM_EVENT = 'defi-open-room';

/** The link entry for a défi id ('escape') or a room id ('contact'). */
export const getDefiLink = (id) => DEFI_LINKS[id] || DEFI_LINKS[ROOM_TO_DEFI[id]] || null;

export const hasDefiUrl = (id) => Boolean(getDefiLink(id)?.url);

/**
 * Go to a défi (same tab) when its URL is set; otherwise show the
 * "Salle en préparation" notice. Returns true when it navigates.
 */
export function goToDefi(id) {
    const link = getDefiLink(id);
    if (link?.inMuseum) {
        const defiId = DEFI_LINKS[id] ? id : ROOM_TO_DEFI[id];
        window.dispatchEvent(new CustomEvent(DEFI_OPEN_ROOM_EVENT, { detail: { id: defiId } }));
        return true;
    }
    if (link?.url) {
        window.location.assign(link.url);
        return true;
    }
    window.dispatchEvent(new CustomEvent(DEFI_NOTICE_EVENT, { detail: { room: link?.room || '' } }));
    return false;
}

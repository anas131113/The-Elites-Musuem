import { DEFI_LINKS, ROOM_TO_DEFI } from '../config/defiLinks';

export const DEFI_NOTICE_EVENT = 'defi-notice';

/**
 * Coming back from a défi app (/?from=docagent): read once at load, then the
 * query is removed from the URL. Used to open the entrance by itself.
 */
export const RETURN_FROM = (() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const from = params.get('from');
    if (!from) return null;
    params.delete('from');
    const q = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (q ? `?${q}` : '') + window.location.hash);
    return from;
})();

/** The link entry for a défi id ('escape') or a room id ('contact'). */
export const getDefiLink = (id) => DEFI_LINKS[id] || DEFI_LINKS[ROOM_TO_DEFI[id]] || null;

export const hasDefiUrl = (id) => Boolean(getDefiLink(id)?.url);

/**
 * Go to a défi (same tab) when its URL is set; otherwise show the
 * "Salle en préparation" notice. Returns true when it navigates.
 */
export function goToDefi(id) {
    const link = getDefiLink(id);
    if (link?.url) {
        window.location.assign(link.url);
        return true;
    }
    window.dispatchEvent(new CustomEvent(DEFI_NOTICE_EVENT, { detail: { room: link?.room || '' } }));
    return false;
}

/**
 * Links to the défis. Each défi is its own project; the museum doors only
 * point to them. TO PLUG IN A DÉFI: paste its URL below. Empty = "en préparation".
 * `overlay: true` = the défi's app runs inside the museum (src/components/ui/DefiOverlay.jsx).
 */
export const DEFI_LINKS = {
  chameleon: { room: "SALLE DES INVENTIONS",    url: "", overlay: true }, // gallery door → Caméléon room (src/chameleon) over the museum
  docagent:  { room: "ATELIER DU CONSERVATEUR", url: "", overlay: true }, // studio door → the team's app (apps/docagent) over the museum, see DefiOverlay.jsx
  detective: { room: "DATA DETECTIVE",          url: "", kiosk: true }, // no door: their kiosk in the corridor (+ ★ menu, map) → src/lib/dataDetectiveBridge.js
  escape:    { room: "SALLE CYBER",             url: "", overlay: true, door: true }, // contact door: keypad 1337, then their game (public/cyber-escape) in the overlay; ★ / map lead to the door
  logs:      { room: "MUSEUM WATCH",            url: "", overlay: true }, // about door → their Museum Watch room (src/museumWatch) over the museum
};

/** Internal door / room id (unchanged from the original project) → défi id. */
export const ROOM_TO_DEFI = {
  gallery: 'chameleon',
  studio: 'docagent',
  about: 'logs',      // door sign MUSEUM WATCH (was La Frise du Temps)
  contact: 'escape',
};

/** Order of the défis in the ★ menu. */
export const DEFI_ORDER = ['chameleon', 'docagent', 'detective', 'escape', 'logs'];

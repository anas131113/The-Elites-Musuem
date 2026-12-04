/**
 * Links to the défis. Each défi is its own project; the museum doors only
 * point to them. TO PLUG IN A DÉFI: paste its URL below. Empty = "en préparation".
 * `overlay: true` = the défi's app runs inside the museum (src/components/ui/DefiOverlay.jsx).
 */
export const DEFI_LINKS = {
  chameleon: { room: "SALLE DES INVENTIONS",    url: "", overlay: true }, // gallery door → Caméléon room (src/chameleon) over the museum
  docagent:  { room: "ATELIER DU CONSERVATEUR", url: "", overlay: true }, // studio door → the team's app (apps/docagent) over the museum, see DefiOverlay.jsx
  detective: { room: "LA FRISE DU TEMPS",       url: "", kiosk: true }, // about door → Data Detective (their kiosk's entry, src/lib/dataDetectiveBridge.js)
  escape:    { room: "SALLE CYBER",             url: "" }, // contact door
  logs:      { room: "MUSEUM WATCH 2046",       url: "", overlay: true }, // opens from the Défis menu
};

/** Internal door / room id (unchanged from the original project) → défi id. */
export const ROOM_TO_DEFI = {
  gallery: 'chameleon',
  studio: 'docagent',
  about: 'detective',
  contact: 'escape',
};

/** Order of the défis in the ★ menu. */
export const DEFI_ORDER = ['chameleon', 'docagent', 'detective', 'escape', 'logs'];

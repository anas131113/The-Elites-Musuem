/**
 * Links to the défis. Each défi is its own project; the museum doors only
 * point to them. TO PLUG IN A DÉFI: paste its URL below. Empty = "en préparation".
 */
export const DEFI_LINKS = {
  chameleon: { room: "SALLE DES INVENTIONS",    url: "" }, // gallery door
  docagent:  { room: "ATELIER DU CONSERVATEUR", url: "/defis/docagent/" }, // studio door → the team's app (apps/docagent, built into public/)
  detective: { room: "LA FRISE DU TEMPS",       url: "" }, // about door
  escape:    { room: "SALLE CYBER",             url: "" }, // contact door
  logs:      { room: "ADMIN · LOGS",            url: "" }, // no door, menu only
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

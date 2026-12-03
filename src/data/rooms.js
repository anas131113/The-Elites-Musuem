/**
 * Museum rooms — DISPLAY names only.
 *
 * The internal room ids ('gallery', 'studio', 'about', 'contact') and the
 * internal door labels ('THE GALLERY', ...) used in CorridorSegment /
 * DoorSection / RoomInterior are NOT changed: they drive textures, sizes
 * and which 3D room is mounted. Only what the visitor reads lives here.
 *
 * `signLines`: text drawn on the small sign above each door (3D, max ~2 lines).
 */
export const ROOMS = {
    gallery: {
        id: 'gallery',
        name: 'Salle des Inventions',
        signLines: ['SALLE DES', 'INVENTIONS'],
        description: 'Les grandes inventions de 2006 à 2046.',
        path: '/gallery',
    },
    studio: {
        id: 'studio',
        name: 'Atelier du Conservateur',
        signLines: ['ATELIER DU', 'CONSERVATEUR'],
        description: 'Les coulisses du musée : archives, fiches et catalogue.',
        path: '/studio',
    },
    about: {
        id: 'about',
        name: 'La Frise du Temps',
        signLines: ['LA FRISE', 'DU TEMPS'],
        description: 'Un vol à travers 40 ans de découvertes, de 2006 à 2046.',
        path: '/about',
    },
    contact: {
        id: 'contact',
        name: 'Salle Cyber',
        signLines: ['SALLE', 'CYBER'],
        description: 'Une salle verrouillée. Des archives ont été effacées…',
        path: '/contact',
    },
};

export const MUSEUM = {
    name: 'THE ELITES MUSEUM',
    subtitle: "Musée des réussites de l'Humanité · 2006 → 2046",
    // 3D fonts have no "→" glyph, use this variant inside the WebGL scene.
    subtitle3D: "Musée des réussites de l'Humanité · 2006 – 2046",
};

/** Internal door label → room id (mirrors DoorSection's own mapping). */
export const LABEL_TO_ROOM_ID = {
    'THE GALLERY': 'gallery',
    'THE STUDIO': 'studio',
    'THE ABOUT': 'about',
    "LET'S CONNECT": 'contact',
};

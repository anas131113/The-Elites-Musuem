/** Padlock animations on the SALLE CYBER door (listened to by CyberLock.jsx). */
export const LOCK_EVENT = 'escape-lock';
export const lockEvent = (action) => window.dispatchEvent(new CustomEvent(LOCK_EVENT, { detail: { action } }));

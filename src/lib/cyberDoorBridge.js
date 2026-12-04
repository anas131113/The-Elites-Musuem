/**
 * ★ menu / map → SALLE CYBER: they never skip the 1337 keypad. Every mounted
 * SALLE CYBER door answers 'cyber:offer' with its distance to the camera and
 * its own click; the nearest one runs it (camera to the door, then the keypad,
 * or straight into the game if the door is already unlocked this visit).
 */
export function goToCyberDoor() {
    const offers = [];
    window.dispatchEvent(new CustomEvent('cyber:offer', { detail: offers }));
    offers.sort((a, b) => a.dist - b.dist);
    offers[0]?.go();
    return offers.length > 0;
}

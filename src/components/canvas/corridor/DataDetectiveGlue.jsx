import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { dd } from '../../DataDetective/store.js';
import { museumCamera } from '../../../lib/dataDetectiveBridge';

/**
 * Wraps THEIR kiosk (+ the Observatory it mounts) without changing it:
 *  - opts every material out of our night-mode recolor (NO_NIGHT_2046),
 *    so their gold / cyan look stays as they built it;
 *  - while the museum's camera is busy (door animation, keypad, inspected
 *    frame…) the kiosk can't be clicked, so two camera moves never fight.
 */
const patched = new WeakSet();
const noRaycast = () => {};

function keepColors(mat) {
    if (!mat || patched.has(mat)) return;
    patched.add(mat);
    Object.assign(mat, { defines: { ...(mat.defines || {}), NO_NIGHT_2046: '' }, needsUpdate: true });
}

const DataDetectiveGlue = ({ children }) => {
    const ref = useRef();
    useFrame(() => {
        const g = ref.current;
        if (!g) return;
        const block = museumCamera.overridden && !dd.get().inRoom;
        g.traverse((o) => {
            if (o.material) (Array.isArray(o.material) ? o.material.forEach(keepColors) : keepColors(o.material));
            if (!o.isMesh) return;
            if (block && o.raycast !== noRaycast) { o.userData.ddRaycast = o.raycast; o.raycast = noRaycast; }
            else if (!block && o.raycast === noRaycast) { o.raycast = o.userData.ddRaycast; }
        });
    });
    return <group ref={ref}>{children}</group>;
};

export default DataDetectiveGlue;

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useDD } from '../DataDetective/store.js';

/**
 * While the visitor is in THEIR Observatory, render it the way it was built
 * (original museum renderer): ACES tone mapping and the original fog
 * (#fafafa, 15 → 50) instead of our night settings. Our bloom is off too
 * (App.jsx). Restored on the way out.
 */
const DataDetectiveRenderMode = () => {
    const inRoom = useDD((s) => s.inRoom);
    const gl = useThree((s) => s.gl);
    const scene = useThree((s) => s.scene);
    useEffect(() => {
        if (!inRoom) return undefined;
        const prev = { toneMapping: gl.toneMapping, fog: scene.fog };
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        scene.fog = new THREE.Fog('#fafafa', 15, 50);
        return () => {
            gl.toneMapping = prev.toneMapping;
            scene.fog = prev.fog;
        };
    }, [inRoom, gl, scene]);
    return null;
};

export default DataDetectiveRenderMode;

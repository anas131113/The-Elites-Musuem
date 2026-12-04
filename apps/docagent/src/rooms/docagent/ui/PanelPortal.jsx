import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const _ahead = new THREE.Vector3();
const screenOrigin = (_el, _camera, size) => [size.width / 2, size.height / 2];
const NO_EVENTS_FALLBACK_MS = 800;

/**
 * Mounts a full-viewport DOM overlay that lives and dies with the room.
 *
 * - `fullscreen` + a constant `calculatePosition` pin the overlay to the
 *   viewport instead of following a 3D point.
 * - The anchor follows the camera (1 m ahead) so drei never hides the overlay
 *   as "behind the camera", wherever the corridor places the room.
 * - The overlay ignores pointer events; only the panel itself captures them,
 *   so the canvas stays clickable (sky stars, step 5).
 * - Html is mounted only once the Canvas has connected its events: drei picks
 *   its DOM target from `events.connected`, and a target that changes right
 *   after mount makes it unmount its React root mid-render (React 19 race),
 *   leaving the overlay empty.
 */
export function PanelPortal({ children }) {
  const anchor = useRef(null);
  const camera = useThree((s) => s.camera);
  const connected = useThree((s) => !!s.events.connected);
  // Canvas without an event system: `connected` never comes, mount anyway.
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    if (connected) return undefined;
    const id = setTimeout(() => setFallback(true), NO_EVENTS_FALLBACK_MS);
    return () => clearTimeout(id);
  }, [connected]);

  useFrame(() => {
    const a = anchor.current;
    if (!a?.parent) return;
    _ahead.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    a.parent.updateWorldMatrix(true, false);
    a.position.copy(a.parent.worldToLocal(_ahead));
  });

  return (
    <group ref={anchor}>
      {(connected || fallback) && (
        <Html fullscreen calculatePosition={screenOrigin} zIndexRange={[40, 0]} style={{ pointerEvents: 'none' }}>
          {children}
        </Html>
      )}
    </group>
  );
}

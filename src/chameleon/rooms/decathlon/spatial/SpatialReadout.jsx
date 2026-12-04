import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { nearbyProduct, proximityStations } from './proximity.js';

export default function SpatialReadout({ controls, onNearby, blocked }) {
  const camera = useThree(state => state.camera);
  const size = useThree(state => state.size);
  const position = useRef(new Vector3());
  const gaze = useRef(new Vector3());
  const projected = useRef(new Vector3());
  const last = useRef('');
  const lastPose = useRef([]);
  const lastPixel = useRef([]);
  useFrame(() => {
    camera.getWorldPosition(position.current);
    camera.getWorldDirection(gaze.current);
    const p = position.current, g = gaze.current;
    const previous = lastPose.current;
    let nearby = controls.nearby;
    if (p.x!==previous[0] || p.z!==previous[1] || g.x!==previous[2] || g.z!==previous[3] || controls.dismissed.size!==previous[4]) {
      nearby = nearbyProduct([p.x,p.y,p.z], [g.x,g.y,g.z], nearby?.id, controls.dismissed);
      lastPose.current = [p.x,p.z,g.x,g.z,controls.dismissed.size];
    }
    controls.nearby = nearby;
    const anchor = blocked && controls.anchor ? controls.anchor : nearby?.id;
    if (anchor && controls.space) {
      projected.current.set(...proximityStations[anchor].tablet).project(camera);
      const x = Math.round(Math.max(20, Math.min(size.width - 20, (.5 + projected.current.x / 2) * size.width)));
      const y = Math.round(Math.max(84, Math.min(size.height - 105, (.5 - projected.current.y / 2) * size.height)));
      if (x!==lastPixel.current[0] || y!==lastPixel.current[1] || controls.space!==lastPixel.current[2]) {
        controls.space.style.setProperty('--anchor-x', x + 'px');
        controls.space.style.setProperty('--anchor-y', y + 'px');
        lastPixel.current=[x,y,controls.space];
      }
    }
    const key = nearby ? nearby.id + ':' + nearby.interactive : '';
    if (last.current !== key) {
      last.current = key;
      onNearby?.(nearby);
    }
  });
  return null;
}

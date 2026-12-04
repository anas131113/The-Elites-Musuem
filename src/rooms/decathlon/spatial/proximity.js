import { workshopBays } from '../circular.js';
import { clearSegment } from './layout.js';

export const productStations = {
  textile: { approach: [-4.15, 1.7, .62], tablet: [-2.83, 2.12, .22] },
  gravel: { approach: [4.15, 1.7, .62], tablet: [2.78, 2.18, .26] },
};

export const proximityStations={
  ...productStations,
  terrain:{approach:[5.35,1.7,-5.24],tablet:[3.0,2,-5.9],panel:'terrain'},
  core:{approach:[0,1.7,-1.4],tablet:[1.08,2.1,-2.4],panel:'profile'},
  timeline:{approach:[0,1.7,-8.86],tablet:[1.89,1.52,-9.26],panel:'timeline'},
  ...Object.fromEntries(workshopBays.map(({id,x},index)=>[id,{approach:[x,1.7,-5.68],tablet:[x+(index===0?.58:-.54),2.02,-6.24],workshopIndex:index}])),
};

export const proximityLimits = { enter: 2.5, leave: 3.05, interact: 1.6 };

export function nearbyProduct(position, direction, current, dismissed) {
  let winner = null;
  for (const [id, {approach,workshopIndex,panel}] of Object.entries(proximityStations)) {
    const dx = approach[0] - position[0];
    const dz = approach[2] - position[2];
    const distance = Math.hypot(dx, dz);
    const leave=workshopIndex===undefined ? proximityLimits.leave : 2.15;
    if (distance > leave) dismissed.delete(id);
    const existing = current === id;
    const limit=workshopIndex===undefined ? (existing ? leave : proximityLimits.enter) : (existing ? leave : 1.78);
    const facing = (dx * direction[0] + dz * direction[2]) / Math.max(distance, .01);
    if (dismissed.has(id) || distance > limit ||
        (distance > .65 && facing < (existing ? -.26 : .16)) || !clearSegment(position, approach)) continue;
    if (!winner || distance - (existing ? .23 : 0) < winner.distance - (winner.id === current ? .23 : 0)) {
      winner = {id, distance, interactive: distance <= proximityLimits.interact, workshopIndex, panel};
    }
  }
  return winner;
}

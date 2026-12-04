import { DefaultLoadingManager } from 'three';
import { installCollector } from './collector';
import { ROOMS } from '../data/rooms';

export const watchBase = import.meta.env.VITE_MUSEUM_WATCH_URL?.replace(/\/$/, '');
export let room = 'unknown';
export function setWatchRoom(value) {
  room = value || 'corridor';
}
export const watch = installCollector({
  base: watchBase || undefined,
  getRoom: () =>
    room !== 'unknown' ? room : Object.values(ROOMS).find((entry) => entry.path === location.pathname)?.id,
  environment: import.meta.env.MODE,
  version: import.meta.env.VITE_MUSEUM_VERSION,
});
const previous = DefaultLoadingManager.onError;
DefaultLoadingManager.onError = (file) => {
  watch.capture(undefined, {
    source: 'asset',
    type: 'ThreeAssetLoadError',
    file,
    component: 'three-loading-manager',
  });
  previous?.call(DefaultLoadingManager, file);
};

// @ts-check
import { lazy } from 'react';

/** @typedef {{id: string, name: string, description: string, theme: string, route: string, entrance: [number,number,number], camera: {position: [number,number,number], target: [number,number,number]}, loading: string, accessibility: string, available: boolean, Component: import('react').LazyExoticComponent<import('react').ComponentType<any>>}} Room */

/** @param {string} id @param {string} name @param {string} description @param {string} theme
 * @param {number} index @param {Room['Component']} Component @param {boolean} [available] @returns {Room} */
function defineRoom(id, name, description, theme, index, Component, available = false) {
  const x = (index - 3.5) * 5;
  return {
    id, name, description, theme, available, Component, route: '/rooms/' + id,
    entrance: [x, 0, 0], camera: { position: [x + 0.7, 2.4, 8.4], target: [x, 1.35, 0] },
    loading: 'Opening ' + name + '…', accessibility: available ? 'Full HTML exhibit and optional interactive 3D' : 'HTML integration placeholder',
  };
}

export const rooms = [
  defineRoom('robotics', 'AI and Robotics', 'Intelligence, embodied', '#a855f7', 0, lazy(() => import('../rooms/robotics.jsx'))),
  defineRoom('decathlon', 'Decathlon · Sport Beyond 2046', 'Equipment that adapts to you', '#c5f542', 1, lazy(() => import('../rooms/decathlon/DecathlonRoom.jsx')), true),
  defineRoom('cyber-vault', 'Cyber Vault', 'Cyber Escape Challenge', '#00e5ff', 2, lazy(() => import('../rooms/cyber-vault.jsx'))),
  defineRoom('truth-lab', 'Truth Lab', 'Data Detective', '#ff7139', 3, lazy(() => import('../rooms/truth-lab.jsx'))),
  defineRoom('knowledge-archive', 'Knowledge Archive', 'DocAgent', '#c3b1ff', 4, lazy(() => import('../rooms/knowledge-archive.jsx'))),
  defineRoom('control-center', 'Museum Control Center', 'Error Logging', '#fbbf24', 5, lazy(() => import('../rooms/control-center.jsx'))),
  defineRoom('planet-earth', 'Planet Earth', 'Our living home', '#5eead4', 6, lazy(() => import('../rooms/planet-earth.jsx'))),
  defineRoom('beyond-earth', 'Beyond Earth', 'Exploration beyond our planet', '#8ea4ff', 7, lazy(() => import('../rooms/beyond-earth.jsx'))),
];

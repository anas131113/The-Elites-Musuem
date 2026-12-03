/**
 * Défi registry: the ONE place that lists the défi panels.
 *
 *   id        used with openDefi(id) (src/context/DefiContext.jsx)
 *   title     shown on buttons (menu, rooms) and to screen readers
 *   room      internal room id whose "défi" button opens it ('gallery' | 'studio' | 'about' | 'contact'), or null
 *   component the panel; receives { onClose, ...props passed to openDefi }
 *
 * SHARED FILE: tell the team before changing it (each défi owns only its own entry).
 */
import { CyberEscapePanel } from './escape';
import { DataDetectivePanel } from './detective';
import { ChameleonPanel, BoutiquePanel } from './chameleon';
import { DocAgentPanel } from './docagent';
import { LogsAdminPage } from './logs';

export const DEFIS = [
    { id: 'chameleon', title: 'Fiches caméléon', room: 'gallery', component: ChameleonPanel },
    { id: 'boutique', title: 'Boutique du futur', room: null, component: BoutiquePanel },
    { id: 'docagent', title: 'DocAgent', room: 'studio', component: DocAgentPanel },
    { id: 'detective', title: 'Hall of Fame (Data Detective)', room: 'about', component: DataDetectivePanel },
    { id: 'escape', title: 'Opération Mémoire Effacée', room: 'contact', component: CyberEscapePanel },
    { id: 'logs', title: 'Journal des erreurs (admin)', room: null, component: LogsAdminPage },
];

export const getDefi = (id) => DEFIS.find((d) => d.id === id) || null;

/** The défi opened by a room's button. */
export const getDefiForRoom = (roomId) => DEFIS.find((d) => d.room === roomId) || null;

import DefiPanel from '../shared/DefiPanel';
import EnConstruction from '../shared/EnConstruction';

/**
 * CYBER ESCAPE — "Opération Mémoire Effacée"  (owner: feat/escape)
 * Opens from the Salle Cyber (room id 'contact'). See docs/TEAM.md.
 */
export const CyberEscapePanel = ({ onClose }) => (
    <DefiPanel id="defi-escape" subtitle="Défi · Cyber Escape" title="Opération Mémoire Effacée" onClose={onClose}>
        <EnConstruction defiName="Cyber Escape" owner="src/features/escape/" />
    </DefiPanel>
);

export default CyberEscapePanel;

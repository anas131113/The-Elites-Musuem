import DefiPanel from '../shared/DefiPanel';
import EnConstruction from '../shared/EnConstruction';

/**
 * DATA DETECTIVE — "Hall of Fame" + "Vérifier ce résultat 🔎"  (owner: feat/detective)
 * Opens from La Frise du Temps (room id 'about'). See docs/TEAM.md.
 */
export const DataDetectivePanel = ({ onClose }) => (
    <DefiPanel id="defi-detective" subtitle="Défi · Data Detective" title="Hall of Fame des inventions" onClose={onClose}>
        <EnConstruction defiName="Data Detective" owner="src/features/detective/" />
    </DefiPanel>
);

export default DataDetectivePanel;

import DefiPanel from '../shared/DefiPanel';
import EnConstruction from '../shared/EnConstruction';

/**
 * DESCRIPTION PRODUIT CAMÉLÉON (Decathlon)  (owner: feat/chameleon)
 * Opens from the Salle des Inventions (room id 'gallery'). See docs/TEAM.md.
 *
 * Props passed through openDefi('chameleon', { inventionId }) arrive here.
 */
export const ChameleonPanel = ({ onClose, inventionId }) => (
    <DefiPanel id="defi-chameleon" subtitle="Défi · Description produit Caméléon" title="Fiches caméléon" onClose={onClose}>
        <EnConstruction defiName="Caméléon" owner="src/features/chameleon/" />
        {inventionId && <p style={{ textAlign: 'center' }}>Invention demandée : <code>{inventionId}</code></p>}
    </DefiPanel>
);

/** "Boutique du futur" (Decathlon product JSON). Same owner as ChameleonPanel. */
export const BoutiquePanel = ({ onClose }) => (
    <DefiPanel id="defi-boutique" subtitle="Défi · Caméléon" title="Boutique du futur" onClose={onClose}>
        <EnConstruction defiName="Boutique du futur" owner="src/features/chameleon/" />
    </DefiPanel>
);

export default ChameleonPanel;

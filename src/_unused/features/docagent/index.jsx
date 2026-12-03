import DefiPanel from '../shared/DefiPanel';
import EnConstruction from '../shared/EnConstruction';

/**
 * DOCAGENT (multi-agent AI)  (owner: feat/docagent)
 * Opens from the Atelier du Conservateur (room id 'studio'). See docs/TEAM.md.
 * The LLM call goes through functions/api/docagent/run.js (never from the browser).
 */
export const DocAgentPanel = ({ onClose }) => (
    <DefiPanel id="defi-docagent" subtitle="Défi · DocAgent" title="L'atelier des agents" onClose={onClose}>
        <EnConstruction defiName="DocAgent" owner="src/features/docagent/" />
    </DefiPanel>
);

export default DocAgentPanel;

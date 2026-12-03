import DefiPanel from '../shared/DefiPanel';
import EnConstruction from '../shared/EnConstruction';

/**
 * UN CAFÉ, DEUX SUCRES, TROIS ERREURS DANS LES LOGS  (owner: feat/logs)
 *
 * Rendered two ways:
 *  - as a standalone page at /admin/logs (asPage, see src/main.jsx)
 *  - as a panel from the menu (onClose given)
 */
export const LogsAdminPage = ({ onClose, asPage = false }) => (
    <DefiPanel
        id="defi-logs"
        subtitle="Défi · Un café, deux sucres, trois erreurs dans les logs"
        title="Journal des erreurs"
        onClose={onClose}
        asPage={asPage}
    >
        <EnConstruction defiName="Logs" owner="src/features/logs/" />
        {asPage && (
            <p style={{ textAlign: 'center' }}>
                <a className="defi-btn" href="/">← Retour au musée</a>
            </p>
        )}
    </DefiPanel>
);

export default LogsAdminPage;

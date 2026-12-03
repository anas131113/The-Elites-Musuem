/** Standard "work in progress" content used by the skeleton panels. Delete it from your panel when you start. */
const EnConstruction = ({ defiName, owner }) => (
    <div className="defi-wip">
        <p className="defi-wip-badge">En construction 🚧</p>
        <p>Le défi <strong>{defiName}</strong> arrive bientôt.</p>
        {owner && <p className="defi-wip-owner">Dossier : <code>{owner}</code></p>}
    </div>
);

export default EnConstruction;

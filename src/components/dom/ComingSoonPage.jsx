import '../../styles/ComingSoonPage.scss';

/** Standalone page (no 3D) for a défi that has no URL yet, e.g. /admin/logs. */
const ComingSoonPage = ({ room }) => (
    <main className="coming-soon">
        <p className="coming-soon-museum">THE ELITES MUSEUM · 2046</p>
        <h1 className="coming-soon-room">{room}</h1>
        <p className="coming-soon-msg">🚧 Salle en préparation, revenez bientôt</p>
        <a className="coming-soon-back" href="/">← Retour au musée</a>
    </main>
);

export default ComingSoonPage;

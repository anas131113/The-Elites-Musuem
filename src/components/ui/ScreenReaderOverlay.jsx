import { useScene } from '../../context/SceneContext';
import { useGalleryProjects, useStudioContent, useAwards } from '../../data/museumData';
import { ROOMS, MUSEUM } from '../../data/rooms';
import '../../styles/ScreenReaderOverlay.scss';

/**
 * ScreenReaderOverlay — A7 Accessibility
 *
 * Invisible HTML layer providing screen reader access to 3D canvas content.
 * Contains buttons/links matching interactive 3D elements (doors, rooms).
 * Visually hidden via .sr-only but fully accessible to assistive tech.
 */

// Order in which rooms are listed for keyboard / screen reader users
const ROOM_ORDER = ['gallery', 'studio', 'about', 'contact'];

const ScreenReaderOverlay = () => {
    const { hasEntered, isInRoom, currentRoom, teleportTo, requestExit } = useScene();

    // Pobieranie danych do wygenerowania niewidocznego HTML-a dla SEO / robotów
    const projects = useGalleryProjects();
    const studio = useStudioContent();
    const awards = useAwards();

    const currentRoomName = ROOMS[currentRoom]?.name || currentRoom;

    return (
        <div className="sr-overlay" role="complementary" aria-label="Navigation accessible du musée 3D">
            {/* Skip to content link */}
            <a href="#sr-main-nav" className="sr-only sr-focusable">
                Aller à la navigation accessible
            </a>

            {/* Main accessible navigation */}
            <nav id="sr-main-nav" className="sr-only" aria-label="Salles du musée">
                <h1>{MUSEUM.name} — {MUSEUM.subtitle}</h1>
                <h2>Navigation dans le musée</h2>

                {!hasEntered && (
                    <p>Bienvenue à THE ELITES MUSEUM, un musée interactif en 3D. Cliquez ou appuyez sur Entrée sur les portes pour entrer.</p>
                )}

                {hasEntered && !isInRoom && (
                    <>
                        <p>Vous êtes dans le grand hall. Choisissez une salle à visiter :</p>
                        <ul>
                            {ROOM_ORDER.map((id) => (
                                <li key={id}>
                                    <button onClick={() => teleportTo(id)} type="button">
                                        {ROOMS[id].name} — {ROOMS[id].description}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}

                {hasEntered && isInRoom && (
                    <>
                        <p>Vous êtes dans la salle : {currentRoomName}.</p>
                        <button onClick={requestExit} type="button">
                            Retourner au grand hall
                        </button>

                        {/* Room-specific content descriptions */}
                        {currentRoom === 'about' && (
                            <div aria-label="Contenu de La Frise du Temps">
                                <h3>{ROOMS.about.name}</h3>
                                <p>Un vol à travers le temps : les grandes époques de 2006 à 2046, présentées sur des cartes et des îles flottantes dans le ciel.</p>

                                {awards && (
                                    <section>
                                        <h4>Époques</h4>
                                        <ul>
                                            {['sotd', 'sotm', 'other'].map((key) => (
                                                awards[key] && awards[key].items && awards[key].items.map((a, i) => (
                                                    <li key={`${key}-${i}`}>{a.label} - {a.date} {a.url && <a href={a.url}>Voir</a>}</li>
                                                ))
                                            ))}
                                        </ul>
                                    </section>
                                )}
                            </div>
                        )}
                        {currentRoom === 'gallery' && (
                            <div aria-label="Contenu de la Salle des Inventions">
                                <h3>{ROOMS.gallery.name}</h3>
                                <p>Les inventions sont présentées sur des cartes en papier. Cliquez sur une carte pour voir sa fiche.</p>

                                {projects && projects.length > 0 && (
                                    <ul>
                                        {projects.map((p, i) => (
                                            <li key={i}>
                                                <h4>{p.title}</h4>
                                                <p>{p.description}</p>
                                                {p.url && <a href={p.url}>Voir la fiche : {p.title}</a>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                        {currentRoom === 'contact' && (
                            <div aria-label="Contenu de la Salle Cyber">
                                <h3>{ROOMS.contact.name}</h3>
                                <p>Une salle verrouillée au bord de l'eau. Des archives du musée ont été effacées par des pirates.</p>
                            </div>
                        )}
                        {currentRoom === 'studio' && (
                            <div aria-label="Contenu de l'Atelier du Conservateur">
                                <h3>{ROOMS.studio.name}</h3>
                                <p>Les archives du musée sont affichées sur des écrans qui tournent. Cliquez sur un écran pour lire la fiche.</p>

                                {studio && studio.length > 0 && (
                                    <ul>
                                        {studio.map((s, i) => (
                                            <li key={i}>
                                                <h4>{s.title}</h4>
                                                <p>{s.description}</p>
                                                {s.url && <a href={s.url}>Voir le contenu</a>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {/* Quick navigation to other rooms */}
                        <h3>Navigation rapide</h3>
                        <ul>
                            {ROOM_ORDER.filter((id) => id !== currentRoom).map((id) => (
                                <li key={id}>
                                    <button onClick={() => teleportTo(id)} type="button">Aller à : {ROOMS[id].name}</button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </nav>

            {/* Live region for state changes */}
            <div aria-live="polite" aria-atomic="true" className="sr-only">
                {isInRoom && `Entrée dans la salle : ${currentRoomName}`}
            </div>
        </div>
    );
};

export default ScreenReaderOverlay;

/**
 * Cyber Escape "Opération Mémoire Effacée": puzzle texts for the terminals.
 * NO ANSWERS HERE: answers are checked server-side only (SHA-256 hashes in
 * functions/_lib/escape.js). Solutions for the jury: docs/escape/SOLUTIONS.md.
 */
export const PUZZLES = [
    {
        id: 1,
        tag: 'WEB',
        title: 'La Fuite',
        statement: 'Les Effaceurs ont laissé des traces sur le site du musée. Fouillez-le comme le ferait un hacker.',
        files: [], // the site itself is the file
        filesNote: 'Aucun fichier : le site du musée est votre terrain de jeu.',
        hints: ['Les robots savent quelles portes ne pas ouvrir…', 'Regardez /robots.txt'],
        placeholder: 'NOM DE CODE',
    },
    {
        id: 2,
        tag: 'CRYPTO',
        title: 'Le Message Intercepté',
        statement: 'Nous avons intercepté ce message entre Les Effaceurs.',
        files: [{ label: 'message.txt', href: '/escape/message.txt' }],
        hints: ["Ça se termine par '=' … ça ressemble à de la base 64", 'Vigenère, et vous avez déjà la clé'],
        placeholder: 'INV-XXXX',
    },
    {
        id: 3,
        tag: 'FORENSICS',
        title: 'Les Traces',
        statement: "Voici le journal du serveur la nuit de l'attaque. Qui a supprimé INV-2039, et à quelle heure ? Format : IP@HH:MM",
        files: [{ label: 'access.log', href: '/escape/access.log' }],
        hints: ['Cherchez une requête qui détruit, pas une qui lit', 'grep DELETE'],
        placeholder: 'IP@HH:MM',
    },
];

export const BRIEFING = "Cette nuit, le groupe de hackers Les Effaceurs a supprimé une invention de nos archives. Retrouvez leurs traces avant que la mémoire ne s'efface.";

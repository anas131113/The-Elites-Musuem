# Cyber Escape · « Opération Mémoire Effacée »

## L'histoire
Cette nuit, le groupe de hackers **Les Effaceurs** a supprimé une invention des archives
du musée. Le visiteur doit retrouver leurs traces dans la **Salle Cyber** et restaurer
la mémoire avant qu'elle ne s'efface.

## Comment jouer
**Aucune sauvegarde :** chaque chargement de page (ou rafraîchissement) repart de zéro :
porte SALLE CYBER verrouillée, code du clavier à retrouver, seule la porte WEB ouverte,
minuteur et indices remis à zéro, pas de récompense. La victoire (succès « Gardien de la
Mémoire », cadre INV-2039 dans le couloir) ne vaut que pour la visite en cours.

1. **Trouver le code.** La porte SALLE CYBER du couloir est verrouillée (cadenas corail,
   plaque « Accès restreint »). Un des tableaux « Cadre vide ! » cache le code : survolez-le.
2. **Le clavier.** Cliquez sur la porte : un clavier 3D apparaît (souris ou clavier :
   chiffres, Retour arrière, Entrée, Échap). Bon code → cadenas ouvert, cadre corail → teal,
   la porte s'ouvre (pour cette visite seulement).
3. **La salle.** Trois portes : 1 WEB, 2 CRYPTO, 3 FORENSICS. Chaque porte s'ouvre quand la
   précédente est résolue. Derrière : un terminal (énoncé, fichiers, 2 indices à +60 s, réponse).
   Minuteur et barre de progression au mur, panneau « Retour au musée » (ou Échap).
4. **Victoire.** Les lumières passent du rouge au teal, « MÉMOIRE RESTAURÉE », succès
   « Gardien de la Mémoire », et dans le couloir le premier cadre vide affiche
   INV-2039 « Restaurée par vous ».

## Où vit chaque énigme
| Énigme | Indice / fichier | Réponse vérifiée par |
|---|---|---|
| 1 · WEB « La Fuite » | `public/robots.txt` → `public/archives-2046/note.txt` | serveur |
| 2 · CRYPTO « Le Message Intercepté » | `public/escape/message.txt` (Base64 + Vigenère) | serveur |
| 3 · FORENSICS « Les Traces » | `public/escape/access.log` | serveur |

- Textes des énigmes (sans réponses) : `src/escape/puzzles.js`
- Génération des fichiers : `node scripts/escape/generate-puzzles.mjs` (déterministe), preuve
  du déchiffrement : `node scripts/escape/verify-puzzle2.mjs`
- Solutions (jury) : [SOLUTIONS.md](SOLUTIONS.md)

## Code
| Fichier | Rôle |
|---|---|
| `src/escape/escapeStore.js` | état partagé, en mémoire uniquement |
| `src/escape/escapeApi.js` | appels au serveur ; jeton de partie en mémoire |
| `src/escape/CyberLock.jsx`, `Keypad3D.jsx` | cadenas, plaque, clavier 3D |
| `src/escape/CyberRoom.jsx`, `CyberTerminal.jsx`, `CyberVictory.jsx` | salle, terminaux (`<Html transform occlude>`), victoire |
| `src/escape/cyberFlow.js` | couloir ⇄ salle (fondu noir) |
| `functions/api/escape/submit.js`, `functions/_lib/escape.js` | vérification serveur |
| `src/config/theme2046.js` → `escape` | couleurs, code du clavier, pénalité d'indice |

## Sécurité
- **Réponses jamais côté client.** Le navigateur envoie `{ puzzle, answer }` à
  `POST /api/escape/submit` ; seul le serveur décide. `src/` ne contient aucune réponse.
- **Empreintes, pas de réponses.** Le serveur compare `SHA-256(trim + minuscules)` à des
  empreintes stockées (comparaison en temps constant). Les réponses en clair n'existent que
  dans `docs/escape/SOLUTIONS.md`.
- **Ordre imposé côté serveur.** L'énigme N est refusée (403) tant que N-1 n'est pas résolue.
- **Jeton de partie, aucune persistance.** Au premier essai, le navigateur appelle
  `POST /api/escape/start` : le serveur renvoie un jeton de partie signé HMAC-SHA256
  (`ESCAPE_SECRET`) qui contient les énigmes résolues. Le navigateur le garde **en mémoire
  seulement** et l'envoie dans l'en-tête `X-Escape-Run` ; le serveur renvoie un jeton mis à
  jour après chaque réponse. Rafraîchir = plus de jeton = nouvelle partie. Jeton absent,
  modifié ou de plus de 12 h → 403. Rien n'est stocké (ni localStorage, ni cookie ; l'ancien
  cookie `elites_escape` est expiré et les anciennes clés `elites_*` de l'escape sont
  effacées au chargement).
- **Limite de débit.** 5 essais par minute **par IP**, indépendante de la partie (une
  nouvelle partie ne redonne pas d'essais) → 429 + `Retry-After`. La limite par IP est en mémoire (par instance Workers) : best effort ;
  pour une limite stricte, utiliser Cloudflare KV / Durable Objects ou une règle WAF.
- **Journalisation.** Toute erreur passe par `functions/_lib/logger.js` (une ligne JSON),
  pour le défi Logs. Jamais de réponse ni de secret dans les logs.
- **Non secret, assumé :** le code du clavier (1337) est écrit dans le musée, donc vérifié
  côté client. L'identifiant « INV-2039 » apparaît dans l'énoncé de l'énigme 3 (voulu).
- Le contenu complet d'INV-2039 (`functions/_data/inv-2039.json`) n'est renvoyé qu'après
  les 3 énigmes.

## Tester en local
Une seule commande (Vite sur 5173 + Functions via wrangler sur 8788, `/api` relayé par Vite) :
```bash
npm run dev:full
```
puis ouvrir **http://localhost:5173**. Le secret local est dans `.dev.vars` (gitignoré) ;
s'il manque :
```bash
echo "ESCAPE_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" >> .dev.vars
```
- `npm run dev` seul : pas de Functions → le terminal affiche « Serveur indisponible ».
- wrangler local envoie `CF-Connecting-IP=127.0.0.1` : tous les onglets partagent la limite par IP.

**Cloudflare Pages (production)** : définir `ESCAPE_SECRET` dans
Settings → Environment variables (type *Secret*, ≥ 32 caractères aléatoires), sinon
`/api/escape/submit` répond 500.

Remise à zéro : rafraîchir la page (rien n'est sauvegardé).

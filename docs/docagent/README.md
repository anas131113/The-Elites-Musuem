# DocAgent · Atelier du Conservateur

**Défi :** « DocAgent : système intelligent multi-agents d'édition de documents » (Quicky Prime).
Version musée : le conservateur colle un texte brut sur une invention ; cinq agents le
remettent au propre, signalent les problèmes et produisent un cartel de musée exportable.

Logique des agents, protocole, règles locales et interface d'édition : travail de
l'équipe DocAgent (branche `DocAgent`), dans `src/rooms/docagent/` (inchangé).
Intégration musée (salle 3D, serveur, mode IA, confidentialité) : `src/atelier/`, `functions/`.

## Ce que ça fait
- **Analyse** la structure et le sens (dates, personnes, lieux, informations manquantes).
- **Corrige** l'orthographe et la grammaire, sans toucher aux faits (dates, noms, chiffres).
- **Détecte** contradictions et manques : dates incohérentes, **année après 2046**
  (le musée s'arrête en 2046), **inventeur manquant**, nom de famille manquant.
- **Structure** le texte : fiche (nom, années, inventeurs, lieux, organisations).
- **Résume** et produit le **cartel** (seules les corrections acceptées sont appliquées).
- **Exporte** : catalogue **JSON** (`catalogue-<titre>.json`) et fiche **Markdown**.
  Le texte corrigé se télécharge aussi depuis le panneau d'édition (`.txt`).

## Les agents (dans l'ordre)
| Agent | Rôle |
|---|---|
| Analyste | dates, personnes, lieux, organisations, manques |
| Correcteur | fautes (orthographe, accents, accords, grammaire) |
| Vérificateur | contradictions (jamais de réécriture : alerte seulement) |
| Organisateur | paragraphes et titre |
| Rédacteur | version finale, résumé (≤ 170 car.), points à vérifier |

Chaque agent apparaît dans la salle comme une **station** au mur : elle s'allume en ambre
quand l'agent travaille, puis affiche ✓.

## Deux modes, même interface
| | Mode IA | Mode local |
|---|---|---|
| Quand | le serveur a une clé `GROQ_API_KEY` | pas de clé, serveur indisponible, délai dépassé, limite atteinte, clé refusée |
| Comment | chaque agent = un appel Groq (`GROQ_MODEL`, défaut `llama-3.3-70b-versatile`) | règles de l'équipe (`mockAgents.js`) dans le navigateur |
| Envoi | texte **anonymisé** vers Groq | rien ne quitte le navigateur |
| Badge | « Mode IA · Groq <modèle> » | « Mode local · règles, sans IA » |

Un résultat local n'est **jamais** présenté comme de l'IA ; si seuls certains agents ont
répondu par l'IA, le badge indique « Mode mixte · n/5 agents IA ».

Côté serveur (`functions/_lib/docagent.js`) : les règles locales donnent la base
(statistiques, phrases, paragraphes, typographie) ; l'IA fait la partie « intelligente »
(entités, fautes, contradictions, titre, résumé, notes). L'IA cite des mots, **le serveur
retrouve leur position** dans le texte d'origine (l'IA ne choisit jamais les offsets).
Chaque sortie est validée avec `validateAgentOutput` de l'équipe ; invalide → 1 nouvel
essai → règles locales pour cet agent (`source: "local"`).

## Confidentialité (RGPD / AI Act)
- **Avant tout envoi à l'IA**, le serveur retire : e-mails, téléphones, liens contenant
  un jeton/clé/session, noms de personnes privées en contexte de contact ou de signature
  (« Contact : », « Rédigé par », « Cordialement, »…). Les noms d'inventeurs dans le corps
  du texte sont conservés (sujet du cartel). L'écran affiche
  « 🔒 Données personnelles retirées avant l'envoi à l'IA » et ce qui a été retiré.
- **Rien n'est stocké** : ni texte ni résultat, ni côté serveur ni dans le navigateur ;
  les logs ne contiennent jamais le texte ni la clé.
- La clé reste **côté serveur** (Functions) ; le navigateur ne la voit jamais.
- Transparence : panneau « Comment fonctionne DocAgent ? » dans l'écran (modèle, envoi,
  stockage, limites). L'utilisateur accepte ou refuse chaque proposition.
- Limites connues : 600 caractères ; un nom privé écrit sans indice de contact n'est pas
  détecté ; l'IA peut se tromper.

## API
| Route | Rôle |
|---|---|
| `GET /api/docagent/status` | `{ ai, provider, model }` (jamais la clé) |
| `POST /api/docagent` `{ text }` | flux NDJSON du protocole de l'équipe (`schemas.js`) : `start`/`done` × 5, puis `result` (ou `error`) |
| `POST /api/docagent/run` | alias |

Limites : 15–600 caractères (400), 5 analyses / minute / IP (429 + `Retry-After`),
20 s par appel IA. Erreurs → `functions/_lib/logger.js` (défi Logs).
Changer de fournisseur : uniquement `functions/_lib/llm.js`.

## Variables d'environnement
| Variable | Où |
|---|---|
| `GROQ_API_KEY` | clé Groq (console.groq.com → API Keys). Vide = mode local. |
| `GROQ_MODEL` | optionnel (défaut `llama-3.3-70b-versatile`) |

- Local : dans **`.dev.vars`** (gitignoré), puis relancer `npm run dev:full`.
- Production : **Cloudflare Pages → Settings → Environment variables** (type *Secret*),
  puis redéployer.

## Tester
1. `npm run dev:full`, ouvrir http://localhost:5173, entrer dans le musée.
2. Porte **ATELIER DU CONSERVATEUR** (ou carte / menu ★) → la salle.
3. Cliquer sur le bureau → **Exemple** → **Analyser** : les 5 stations s'allument une par
   une ; à la fin, onglets Fiche / Problèmes / Cartel / Résumé / Export.
   L'exemple contient : année 2051 > 2046, inventeur manquant, contradiction 2051/2053,
   poids 3 kg / 12 kg (détecté par l'IA), fautes, données de contact.
4. Export : JSON et Markdown se téléchargent.
5. Sortie : « ⬅ Quitter le bureau », Échap (bureau → salle → couloir), « Retour au musée ».

En terminal (serveur lancé) : `node scripts/docagent/smoke.mjs` affiche le mode, la source
de chaque agent (`ai` / `local`) et le rapport de confidentialité.

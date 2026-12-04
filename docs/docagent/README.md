# DocAgent · Atelier du Conservateur

**Défi :** « DocAgent : système intelligent multi-agents d'édition de documents » (Quicky Prime).
Version musée : le conservateur colle un texte brut sur une invention ; cinq agents le
remettent au propre, signalent les problèmes et produisent un cartel de musée exportable.

**L'application est celle de l'équipe DocAgent, telle quelle** (branche `DocAgent`) :
`apps/docagent/` (interface, salle 3D orbe/particules, styles, agents, protocole), construite dans
`public/defis/docagent/` et servie à **`/defis/docagent/`**. La porte ATELIER DU CONSERVATEUR,
la carte et le menu ★ y mènent ; « ⬅ Retour au musée » (ou Échap) ramène au couloir
(`/?from=docagent` ouvre l'entrée toute seule).

Seules modifications dans ses fichiers :
1. `vite.config.js` : `base: '/defis/docagent/'`, sortie dans `public/defis/docagent/` ;
2. `src/App.jsx` : son `createHttpClient('/api/docagent')` par défaut (son mock avec `?mock`
   ou `?fail=…`) ;
3. `src/App.jsx` : lien « ⬅ Retour au musée » en haut à gauche + Échap (pas pendant la saisie).

Serveur du musée (mode IA, confidentialité, limites) : `functions/`. Construire : `npm run build:docagent`
(inclus dans `npm run build`) ; recommitter `public/defis/docagent/` après une modification.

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

## IA ou règles
- **Clé `GROQ_API_KEY` sur le serveur** : chaque agent = un appel Groq (`GROQ_MODEL`, défaut
  `openai/gpt-oss-120b`). Chaque réponse porte `source: "ai"`.
- **Pas de clé, clé refusée, IA en panne ou trop lente** : le serveur répond quand même avec
  les règles de l'équipe (`mockAgents.js`), `source: "local"` (visible dans la réponse, et
  avec `node scripts/docagent/smoke.mjs`). L'interface de l'équipe n'affiche pas la source.
- **Serveur injoignable** : l'interface affiche son propre message d'erreur (« Impossible de
  joindre le serveur des agents… »). Son mode 100 % local reste accessible avec `?mock`.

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
  du texte sont conservés (sujet du cartel). Le rapport (`privacy` : nombre d'e-mails,
  téléphones, liens, noms retirés) est joint à la réponse ; l'interface de l'équipe ne l'affiche pas.
- **Rien n'est stocké** : ni texte ni résultat, ni côté serveur ni dans le navigateur ;
  les logs ne contiennent jamais le texte ni la clé.
- La clé reste **côté serveur** (Functions) ; le navigateur ne la voit jamais.
- L'utilisateur accepte ou refuse chaque proposition (interface de l'équipe).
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
| `GROQ_MODEL` | optionnel (défaut `openai/gpt-oss-120b`) |

- Local : dans **`.dev.vars`** (gitignoré), puis relancer `npm run dev:full`.
- Production : **Cloudflare Pages → Settings → Environment variables** (type *Secret*),
  puis redéployer.

## Tester
1. `npm run dev:full`, puis ouvrir **http://localhost:5173/defis/docagent/** (ou, dans le musée,
   la porte ATELIER DU CONSERVATEUR / la carte / le menu ★).
2. Utiliser l'application de l'équipe (son texte d'exemple, « Analyser », accepter / refuser,
   télécharger).
3. « ⬅ Retour au musée » ou Échap → retour au couloir.

En terminal (serveur lancé) : `node scripts/docagent/smoke.mjs` affiche si l'IA est active,
la source de chaque agent (`ai` / `local`) et le rapport de confidentialité.

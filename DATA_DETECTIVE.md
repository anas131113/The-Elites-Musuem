# 🔍 Data Detective — Défi BGH Experts & Conseils (Nuit de l'Info 2026)

**Résultat contrôlé :** « Domaine le plus innovant 2006–2046 », affiché sur la borne holographique du couloir du musée et sur le podium 3D de l'**Observatoire des Archives**.

## Trouver le contrôle
- **Dans le musée :** entrer → scroller dans le couloir → borne holographique suspendue après « The Gallery » → cliquer
- **Accès direct :** `<URL_DEPLOYEE>/#data-detective` → ouvrir les portes du musée → téléportation automatique dans l'Observatoire

## Rejouer le cas (1 min)
1. **Résultat** : le podium 3D affiche *Santé — 12* au centre (non vérifié).
2. **Source** : règle `COUNT(*) GROUP BY domaine` ; les 4 cubes fautifs de l'orbite deviennent rouges. Cliquer #11 : le laser le cible, la fiche s'ouvre.
3. **Rejouer** : « Lancer le scan laser » → les 4 anomalies partent en quarantaine → **Santé 12 → 10, IA 11 devient n°1**. Tableau Avant/Après/Δ + preuves.
4. **Décider** : accepter la correction ou laisser l'anomalie à vérifier + motif obligatoire.
5. **Journal** : le monolithe surgit avec la décision gravée (motif, empreintes SHA-256, chaîne valide). Échap → retour au couloir : la borne affiche le résultat retenu.

## Anomalies (données : `src/components/DataDetective/data/innovations.json`)
| Ligne | Type | Règle |
|---|---|---|
| #11 « Crispr Cas 9 » | Doublon de #1 | nom normalisé + année identiques |
| #12 « vaccin ARNm covid-19 » | Doublon de #2 | idem |
| #32 « Fusion nucléaire commerciale » 2051 | Incohérence | année ∉ [2006–2046] |
| #46 « iPhone » | Donnée manquante | domaine vide |

## Justesse mathématique
| Domaine | Avant | Après | Δ |
|---|---|---|---|
| Santé | 12 | 10 | −2 |
| IA | 11 | 11 | 0 |
| Énergie | 9 | 8 | −1 |
| Espace | 7 | 7 | 0 |
| Environnement | 6 | 6 | 0 |
| Non classé | 1 | exclu | −1 |

Invariants vérifiés par tests automatisés (`npm test`, 12 tests) :
- 42 valides + 4 anomalies = 46 lignes (aucune ligne perdue ni comptée deux fois)
- Σ Δ = −4 = −(nombre d'anomalies)
- Rang « compétition » en cas d'égalité

## Traçabilité
Chaque décision enregistre : date, auteur, choix, motif, résultat initial/corrigé, anomalies, **empreinte SHA-256 du jeu de données**, et le hash de la décision précédente (journal chaîné : toute modification est détectée). Export JSON disponible.

## Code
`src/components/DataDetective/`
- `lib/quality.js` — règles de qualité (doublon, incohérence, manquant)
- `lib/ranking.js` — calcul du classement avant/après
- `lib/journal.js` — journal chaîné SHA-256
- `Observatory.jsx` — salle 3D (podium, orbite de données, laser, quarantaine, monolithe)
- `DataDetectiveSign.jsx` — borne du couloir + téléportation caméra
- `DataDetectiveHUD.jsx` — panneau des 5 étapes

*Base 3D : [portfolio-itom](https://github.com/ITomPoland/portfolio-itom) (MIT, © Tomasz Szmajda). Années ≥ 2027 = projections de l'équipe.*
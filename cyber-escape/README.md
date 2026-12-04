# Cyber Escape Challenge (Flask)

Mini-jeu d'évasion numérique à intégrer dans l'application principale de la Nuit de l'Info.

## Lancer en local
```bash
pip install -r requirements.txt
SITE_NAME="Nom de votre site" python app.py   # http://localhost:5000
```

## Personnaliser (obligatoire : lien avec le contexte du site)
- `SITE_NAME` : nom de votre application, repris dans le scénario.
- `FLAG` : flag affiché à la fin (défaut `NDI{NUIT_BLANCHE_RESOLUE}`).
- `SECRET_KEY` : clé de signature des sessions. À définir en production.
- Les textes du scénario sont dans `DOORS` (`app.py`) et dans `templates/`.

## Intégrer à votre site
Sans Flask : copiez les routes de `app.py` dans votre backend et liez la page `/` depuis un menu « Cyber Escape Challenge ».
Avec un autre backend : gardez ce service et ajoutez un lien vers lui depuis votre site.

## Déployer (lien public)
Render, Railway ou PythonAnywhere : commande de démarrage `gunicorn app:app`, puis ajoutez les variables ci-dessus.

## Sécurité
Les réponses restent côté serveur, la progression est dans un cookie de session signé, les portes ne s'ouvrent que dans l'ordre, les pages des portes 2 et 3 refusent l'accès tant que la porte précédente n'est pas validée, et les tentatives sont limitées à une par seconde.

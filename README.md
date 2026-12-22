# Français B2

Application d'apprentissage construite à partir du *Cours DELF B2 – Guide de préparation* (22 pages).
Next.js (App Router), TypeScript, React, Tailwind CSS. Stockage local (IndexedDB), synchronisation Postgres optionnelle.

## Installation
Node.js 20 ou plus.

    npm install
    npm run dev        # http://localhost:3000

## Vérifications
    npm test                       # correction, SRS, statistiques, synchro, contenu
    npm run typecheck
    npm run build && npm start     # puis, dans un autre terminal :
    pip install playwright && playwright install chromium
    npm run test:e2e
    python3 scripts/verify-coverage.py chemin/Cours_DELF_B2.pdf content/delf-b2/cours.md   # nécessite pdftotext

## Déploiement sur Vercel
1. Mets le dossier dans un dépôt GitHub **privé** (il contient le texte complet du cours).
2. Sur vercel.com : « Add New → Project », importe le dépôt, puis « Deploy ». Aucun réglage n'est requis.
   Sans GitHub : `npx vercel` puis `npx vercel --prod` depuis ce dossier.

L'URL Vercel de production est publique : quiconque la connaît peut lire le cours.

### Synchronisation entre appareils (optionnelle)
1. Dans le projet Vercel, ajoute une base Neon (onglet « Storage ») : `DATABASE_URL` est alors définie.
2. Ajoute la variable `SYNC_KEY` : au moins 24 caractères aléatoires (`openssl rand -hex 32`).
3. Redéploie, saisis la clé dans « Paramètres » sur chaque appareil, puis « Synchroniser ».

Les tables sont créées automatiquement. L'application est mono-utilisateur : la clé donne accès à toute la progression.
La synchronisation est manuelle.

## Sauvegarde
« Paramètres → Exporter » produit un fichier JSON ; « Importer » le fusionne, y compris après un effacement.

## Organisation
    content/delf-b2/    contenu pédagogique (texte, exercices, compléments) — séparé de l'interface
    scripts/            génération des données et contrôle de couverture
    src/lib/            logique pure (correction, SRS, stats, synchro)
    src/app, components interface

## Ajouter un autre PDF
Le format de `content/delf-b2/` est réutilisable, mais l'application ne charge aujourd'hui qu'un seul cours.
`scripts/build-content.ts` et `src/lib/content.ts` supposent la structure de celui-ci (chapitres 2 et 3 pour les règles) :
un second cours demande de les paramétrer et d'ajouter un sélecteur de cours.

## Limites connues
- La qualité de la dictée dépend des voix du système. « Pause » reprend au début du segment en cours.
- Les types « accord » et « conjugaison » sont déduits par heuristique, d'où la mention « probable ».
- Les réponses libres ne sont reconnues que parmi les variantes prévues ; les phrases avec un mot se valident par auto-évaluation.
- Les fautes de frappe comptent dans les statistiques mais n'alimentent pas la révision.
- Pas de mode hors ligne installable : la page doit avoir été chargée avec une connexion.

## Guvia Learn : niveaux A2, B1, B2

- Registre : `src/lib/levels.ts`. Contenu chargé à la demande : `src/lib/content-loader.tsx`.
- Données : `content/delf-b2/` (B2) ; `content/a2/course.json` et `content/b1/course.json` produits par
  `python3 -I scripts/extract-livrets.py <dossier avec a2-m1.pdf … b1-m4.pdf>` (nécessite pdfplumber et pdftotext).
- Les identifiants B2 n'ont pas de préfixe, ceux des autres niveaux commencent par `a2:` / `b1:`. Une séance sans `level` est en B2.
  Aucune migration : la base `fr-b2` et les clés `fr-b2-*` sont conservées. Ne pas les renommer.

### Ajouter C1 ou C2
1. Produire `content/c1/course.json` au format `Course` (identifiants préfixés `c1:`).
2. L'ajouter à la liste des niveaux de `scripts/build-content.ts` (écrit `src/data/c1.json` et le résumé).
3. Ajouter le chargeur dans `src/lib/content-loader.tsx`, les imports dans `src/app/bibliotheque/[chapitre]/page.tsx`.
4. Passer `available: true` dans `src/lib/levels.ts`, puis actualiser les textes de la page « À propos ».

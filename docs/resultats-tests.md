# Résultats des tests (22/12/2026)

- npm audit : 0 vulnérabilité à l'installation
- Typage et build de production : sans erreur
- Tests unitaires : 16/16
- Parcours navigateur (Chromium, 4 formats) : 25/25
- Non testé : voix de synthèse réelle, appareils physiques, Safari, Firefox, base Neon et route de synchro en conditions réelles, déploiement Vercel.

```
      Tests  16 passed (16)
OK    ordinateur : 11 pages sans débordement horizontal []
OK    ordinateur : aucune erreur console []
OK    tablette : 11 pages sans débordement horizontal []
OK    tablette : aucune erreur console []
OK    tablette : zone de frappe visible à la saisie {'x': 179, 'y': 272, 'width': 620, 'height': 102}
OK    mobile : 11 pages sans débordement horizontal []
OK    mobile : aucune erreur console []
OK    mobile : zone de frappe visible à la saisie {'x': 33, 'y': 359.5, 'width': 324, 'height': 102}
OK    mobile-paysage : 11 pages sans débordement horizontal []
OK    mobile-paysage : aucune erreur console []
OK    mobile-paysage : zone de frappe visible à la saisie {'x': 37, 'y': 72, 'width': 770, 'height': 102}
OK    frappe : séance terminée Séance enregistrée : 226 MPM, 97 % de précision.
OK    frappe : faute corrigée comptée 1
OK    frappe : arrêt automatique à 30 s 
OK    grammaire : bonne réponse reconnue 
OK    grammaire : erreur détaillée 
OK    dictée : réponse non révélée 
OK    dictée : correction affichée 
OK    vocabulaire : QCM corrigé 
OK    révision : les erreurs sont proposées Commencer (3)
OK    historique : séances conservées après rechargement 5
OK    sauvegarde : restauration après effacement 5/5
OK    sauvegarde : restauration sur un autre appareil 
OK    thème sombre conservé 
OK    parcours : aucune erreur JavaScript []
25/25 vérifications réussies
```

## Comparaison mot à mot avec le PDF
```
1 76 manquants {} ajoutés {}
2 53 manquants {} ajoutés {}
3 213 manquants {'1h': 2} ajoutés {'1': 2, 'h': 2}
4 332 manquants {'parfai': 1, 't': 1} ajoutés {'parfait': 1}
5 304 manquants {} ajoutés {}
6 408 manquants {} ajoutés {}
7 306 manquants {} ajoutés {}
8 120 manquants {} ajoutés {}
9 262 manquants {} ajoutés {}
10 398 manquants {} ajoutés {}
11 319 manquants {} ajoutés {}
12 218 manquants {} ajoutés {}
13 299 manquants {} ajoutés {}
14 384 manquants {} ajoutés {}
15 394 manquants {} ajoutés {}
16 280 manquants {} ajoutés {}
17 442 manquants {} ajoutés {}
18 379 manquants {} ajoutés {}
19 328 manquants {} ajoutés {}
20 127 manquants {} ajoutés {}
21 319 manquants {} ajoutés {}
22 22 manquants {} ajoutés {}
pages 22 avec écart 2
```

## Évolution multi-niveaux (2026-12-22)
- `tsc --noEmit` : sans erreur. `npm run build` : réussi.
- Tests unitaires : 21/21.
- Bout en bout (Chromium, ordinateur, tablette, mobile portrait et paysage) : 43/43, dont reprise de données B2 au format précédent et séparation des niveaux.
- Non testé : voix réelle, appareils physiques, Safari, Firefox, synchronisation Neon réelle, hébergement Vercel.

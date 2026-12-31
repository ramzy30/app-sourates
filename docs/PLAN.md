# Plan
État : étape 1 réussie sur l'iPhone de l'utilisateur (Safari et écran d'accueil, écran verrouillé) ; corrections en ligne (https://ramzy30.github.io/app-sourates/), boutons précédent/suivant à confirmer sur iPhone.

## Étapes
- [x] 0 Cadrage : validé par l'utilisateur
- [x] 1 Preuve : Al-Fatiha, Alafasy, boucle verset et mots, mot illuminé, en ligne ; réussie si 5 min écran verrouillé, dans Safari ET depuis l'écran d'accueil
- [ ] 2 Données : 114 sourates, 3 récitateurs, tests au vert, rapport d'anomalies
- [ ] 3 Lecteur : sélection, réglages, 3 lignes, illumination
- [ ] 4 Design, liste, recherche
- [ ] 5 Mode voiture et Bluetooth
- [ ] 6 Hors ligne, reprise, favoris
- [ ] 7 Recette finale

## Questions ouvertes
- (aucune)

## Sources vérifiées (31/12/2026)
- Arabe : tanzil.net, Uthmani, CC BY 3.0 ; copie fidèle seulement, mention et lien tanzil.net obligatoires ; 6236 versets comptés
- Phonétique : tanzil.net/trans/en.transliteration, non commercial ; 6236 versets, 369 dont le nombre de mots diffère de l'arabe ; anglaise, aucune version française trouvée (QUL compris)
- Français (retenu) : Rachid Maach, quranenc.com clé french_rashid v1.0.6 ; republication permise sans modification, avec source, éditeur, n° de version et mises à jour ; 6236 versets, aucun vide ; 1330 ont des notes, à garder accessibles (suppression interdite)
- Écarté : Hamidullah, tanzil.net/trans/fr.hamidullah, non commercial ; 6236 versets ; absente de la liste actuelle de l'API QuranEnc
- Horodatages : cpfair/quran-align, release 2016-11-24, CC BY 4.0 ; 3 récitateurs, 6236 versets chacun ; README : écart moyen < 73 ms avec une autre source
- Audio : everyayah.com/data/{Alafasy_128kbps, Abdul_Basit_Murattal_64kbps, Husary_64kbps}/SSSVVV.mp3, un fichier par verset, CORS ouvert (*) ; AUCUNE licence affichée
- Police : Amiri Quran, OFL-1.1 (npm @fontsource/amiri-quran), rendu à valider avec le texte Tanzil
- Écarté : API Quran.com ; conservation limitée à 1 semaine par défaut (lu via recherche, page non ouverte) ; horodatages identiques à quran-align (376 versets testés par récitateur)
- Écarté : QUL ; licence des horodatages non précisée
- Réserve : QUA (QUD-Technologies) ; mots, lettres et répétitions, mais republication interdite, donc incompatible a priori avec un dépôt public

## Décisions
- Traduction : Rachid Maach (choix utilisateur)
- Phonétique : conversion par script de Tanzil vers l'orthographe française, acceptée si la qualité convient ; balises : souligné = son long ou emphatique, gras = muet à l'arrêt ou assimilé
- Audio aux débits exacts des horodatages : les autres débits (Abdul Basit 192, Husary 128) sont décalés d'environ 0,1 s
- Audio lu depuis EveryAyah, pas copié dans le dépôt ; repli Alafasy et Abdul Basit : verses.quran.com (CORS ouvert ; Abdul Basit y est en 192, décalage à corriger)
- Basmala : intégrée au verset 1 dans Tanzil mais absente des horodatages ; affichée à part (sauf sourate 1 où elle est le verset 1, et 9 où elle n'existe pas)
- Signes de pause isolés par une espace dans Tanzil : rattachés au mot précédent, non comptés comme mots
- N répétitions puis verset suivant : tester aussi une piste unique préassemblée, pour moins dépendre du JavaScript écran verrouillé
- Dépôt : github.com/ramzy30/app-sourates (public), travail poussé directement sur main ; hébergement : GitHub Pages, branche gh-pages = copie de site/ (git subtree split --prefix site, puis push)

- Code : site/ (page sans compilation ; audio.js fabrique la piste, app.js l'interface), scripts/import.py, test_data.py, e2e.js
- « 3× puis suivant » : toute la suite de versets est une seule piste WAV en boucle native, aucun JavaScript pour enchaîner
- Étape 1 : pause fixe de 1 s ; réglages complets à l'étape 3 ; compte rendu affiché au retour après plus de 20 s d'écran éteint
- Notes du traducteur affichées sous le verset, repliées (la licence interdit de les supprimer)

## Risques et anomalies
- R1 levé : la boucle tient écran verrouillé, dans Safari et depuis l'écran d'accueil
- R2 Répétitions du récitateur : non marquées dans quran-align ; ex. Alafasy 78:40, dernier mot fini à 26,3 s sur 33,7 s ; étape 2 : détecter les versets suspects, puis boucle verset seule si la boucle de mots n'est pas fiable
- R3 Horodatages : mots manquants dans 7 versets (Alafasy), 14 (Abdul Basit), 4 (Husary) ; quelques segments groupent plusieurs mots
- R4 Horodatages : indice hors verset sur 2 versets par récitateur (10:1, 13:1 ; 11:1, 13:1 ; 12:1, 15:1) ; cause à trouver à l'étape 2
- R5 Audio sans licence écrite : usage gratuit, non commercial, crédits ; à revoir avant toute monétisation
- R6 levé sur Al-Fatiha : coupe au mot jugée bonne (marges 30 ms avant, 50 ms après, fondu 20 ms)
- R7 Verset long (2:282 Husary, 260 s) : mémoire de l'iPhone à surveiller
- R8 Piste unique assemblée d'avance : 20 Mo pour Al-Fatiha mot à mot, impossible telle quelle sur une longue sourate ; étape 3 : limiter la piste assemblée et tester l'enchaînement sur iPhone verrouillé

## Demandes en cours de route
- Évolution (fondations, traitée tout de suite) : l'utilisateur ne veut rien faire lui-même ; règle ajoutée à CLAUDE.md
- Correction (étape 1, faite) : écran verrouillé, ±10 s au lieu de précédent/suivant ; cause : commandes déclarées avant la lecture, iOS remet ses boutons par défaut ; elles sont redéclarées à chaque démarrage
- Correction (étape 1, faite) : « 3× puis suivant » ignoré en mode Mots ; désormais mot 3 fois, puis mot suivant 3 fois, etc. (groupe : groupes suivants de même taille, sans dépasser la fin du verset), jusqu'à la fin de la sourate
- Évolution (étape 1, faite) : passer de Mots à Verset lance le verset du mot choisi

## Backlog après V1
- (vide)

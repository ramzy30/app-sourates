# Plan
État : V1 validée le 31/12/2026 ; ouverture au public en préparation : phonétique contrôlée, page d'accueil et signalement en ligne, à confirmer par l'utilisateur ; lecture des audios autorisée par Quran.com le 02/01/2027, copie interdite (Cloudflare R2 abandonné).

## Étapes
- [x] 0 Cadrage : validé par l'utilisateur
- [x] 1 Preuve : Al-Fatiha, Alafasy, boucle verset et mots, mot illuminé, en ligne ; réussie si 5 min écran verrouillé, dans Safari ET depuis l'écran d'accueil
- [x] 2 Données : 114 sourates, 6236 versets, 3 récitateurs, tests au vert
- [x] 3 Lecteur : sélection, plage de versets, réglages, 3 lignes, illumination ; + lecture normale sans répétition (verset après verset) ; + sourate et récitateur accessibles sans remonter en haut ; validé par l'utilisateur
- [x] 4 Design, liste, recherche ; validé par l'utilisateur
- [x] 5 Mode voiture et Bluetooth ; feu vert donné, retour précis en voiture non reçu
- [x] 6 Hors ligne, favoris, reprise (à la réouverture : même sourate, récitateur, passage et réglages) ; validé par l'utilisateur
- [x] 7 Recette finale : validée par l'utilisateur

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
- Police de l'interface, de la phonétique et du français : Manrope, OFL-1.1 (npm @fontsource-variable/manrope)
- Noms français des sourates : npm quran-cloud 1.0.0, CC BY-SA 4.0 ; identiques à Quran.com (comparés le 31/12/2026) ; quran-meta (MIT) écarté : noms douteux (107 « L'ustensile »)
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
- Données : site/data/N.json (ar, ph, fr, no = notes, t = [mot début, mot fin, ms, ms], x = récitateurs sans boucle de mots, e = parole après le dernier mot) ; durations.json et repeats.json servent à l'import et aux tests
- Étape 4 : panneau unique (recherche, 114 sourates, récitateur, verset) ; recherche tolérante (site/search.js, test : scripts/search_test.mjs), accepte aussi « 2:255 » et « baqara 255 »
- Étape 5 : mode voiture (icône voiture en bas) : fond noir, boutons de 72 px au moins, boucle activée ou coupée (coupée = retour au nombre de répétitions précédent), écran gardé allumé, rappel de choisir le passage tant que rien ne joue ; volant et Bluetooth passent par Media Session comme l'écran verrouillé
- Étape 6 : favoris = passages (sourate, versets ou mots) ; reprise du dernier passage, récitateur et réglages, sans lancer le son ; téléchargement d'une sourate par récitateur, verset par verset, reprise possible ; tout reste sur le téléphone (localStorage et caches)
- Mise en ligne : lancer scripts/version.py avant le commit (empreinte dans site/sw.js, sans elle les téléphones gardent l'ancienne version), puis tests search_test.mjs, e2e.js, e2e_offline.js, e2e_welcome.js, phrase_test.mjs, i18n_test.mjs, e2e_lang.js, e2e_tajwid.js, e2e_count.js, e2e_words.js, translations.py --check, tafsir.py --check, tajwid.py --check
- Recette du 31/12/2026 : 6236 versets et traductions identiques aux sources, tests données, recherche, lecteur et hors ligne au vert
- Étape 1 : pause fixe de 1 s ; réglages complets à l'étape 3 ; compte rendu affiché au retour après plus de 20 s d'écran éteint
- Étape 3 : répétitions 1× (lecture normale, s'arrête en fin de sourate), 3, 5, 10, ∞ ; après 3/5/10 : suivant ou arrêt ; pause 0 à 5 s, jamais entre les versets d'une plage ni en lecture normale ; vitesse par playbackRate, pause corrigée en vraies secondes ; panneaux en bas pour sourate, verset, récitateur ; réglages non mémorisés avant l'étape 6
- Notes du traducteur affichées sous le verset, repliées (la licence interdit de les supprimer)

## Risques et anomalies
- R1 levé : la boucle tient écran verrouillé, dans Safari et depuis l'écran d'accueil
- R2 traité : reprises du récitateur cherchées dans le son (12 690 versets analysés) ; le mot est limité à la pause dans 272 versets (Alafasy), 46 (Basit), 79 (Husary) ; détection automatique, non vérifiée à l'oreille ; pendant une reprise l'illumination reste sur le dernier mot
- R3 traité : mots non datés ou sans durée réunis au mot voisin (illuminés ensemble), environ 104 versets (Alafasy), 93 (Basit), 35 (Husary)
- R3 suite : 104 groupes séparés par comparaison du son avec un autre récitateur (scripts/splits.py ; sur des mots déjà datés, écart médian 30 à 50 ms, 4 à 12 % au-delà de 400 ms) ; 177 groupes restent illuminés ensemble (résultat peu sûr), dont 35 de plus de 3 s ; non vérifié à l'oreille
- R4 traité : signe de pause compté comme un mot par quran-align (10:1, 11:1, 12:1, 13:1, 15:1 selon le récitateur), recalé
- R5 Audio sans licence écrite : usage gratuit, non commercial, crédits ; à revoir avant toute monétisation
- R6 levé sur Al-Fatiha : coupe au mot jugée bonne (marges 30 ms avant, 50 ms après, fondu 20 ms)
- R7 Verset long (2:282 Husary, 260 s) : mémoire de l'iPhone à surveiller
- R8 levé : pistes de 240 s enchaînées écran verrouillé ; Al-Baqara plus de 10 min sur l'iPhone de l'utilisateur
- R9 iOS peut effacer les données d'un site non ajouté à l'écran d'accueil après 7 jours sans visite : conseiller l'écran d'accueil pour le hors ligne
- R10 Volant et autoradio Bluetooth jamais testés en vrai (l'utilisateur n'a pas de voiture compatible) ; les AirPods, même mécanisme, fonctionnent

- A1 Boucle de mots désactivée (verset entier à la place) : Alafasy 11:21, 37:152 ; Basit 5:89, 6:70, 15:5, 33:54, 37:23, 38:14 (passages non datés)
- A2 Alafasy 37:152 : fichier audio recoupé depuis les horodatages, recalé de 12,69 s par estimation
- A3 levé : phonétique contrôlée mot à mot (scripts/phonetics.py et check_phonetics.py) contre l'arabe voyellé, puis Quran.com (comparaison seulement, rien n'en est copié) ; mot corrigé, toujours tiré de l'arabe, seulement si les deux contredisent Tanzil : 123 coquilles (phonetic_fixes.json) ; écriture précisée : hamza ’, ‘ayn ‘, « o » de Tanzil en « ou », hou/hi allongés, tiret entre s-h, t-h, d-h, k-h ; 180 écarts mineurs laissés comme Tanzil ; pas de relecture humaine
- A4 « ba'da ma » (2:181, 8:6, 13:37) et 28:29 : deux mots arabes illuminés ensemble, sinon tout le verset se décalait

## Demandes en cours de route
- Évolution (fondations, traitée tout de suite) : l'utilisateur ne veut rien faire lui-même ; règle ajoutée à CLAUDE.md
- Correction (étape 1, faite) : écran verrouillé, ±10 s au lieu de précédent/suivant ; cause : commandes déclarées avant la lecture, iOS remet ses boutons par défaut ; elles sont redéclarées à chaque démarrage ; confirmé sur iPhone
- Correction (étape 1, faite) : « 3× puis suivant » ignoré en mode Mots ; désormais mot 3 fois, puis mot suivant 3 fois, etc. (groupe : groupes suivants de même taille, sans dépasser la fin du verset), jusqu'à la fin de la sourate
- Évolution (étape 1, faite) : passer de Mots à Verset lance le verset du mot choisi
- Correction bloquante : reprise après une pause écran verrouillé ; cause : iOS endort la page dès qu'aucun son ne joue ; 1er essai (changer de piste) en échec ; 2e essai (seconde piste audio inaudible) : reprise confirmée sur iPhone, mais icône inversée et AirPods inertes (voir plus bas), car iOS affichait la piste inaudible
- Correction bloquante : icône de l'écran verrouillé inversée pendant la pause ; confirmée sur iPhone (signal d'éveil passé en Web Audio, 10 min max en pause)
- AirPods sans effet : fausse alerte, ils étaient en panne dans toutes les applis ; après reconnexion tout marche avec précédent/suivant ; en cas de récidive, tester d'abord une autre appli
- Journal technique provisoire : retiré à l'étape 7
- Demande : notification à chaque fin de travail, règle ajoutée à CLAUDE.md
- Évolution (étape 3) : mode « lecture normale » en plus de « en boucle » et « 3× puis suivant » (fait)
- Évolution (étape 3, au lieu de 4, car gênant dès maintenant) : sourate et récitateur toujours accessibles (fait)
- Reprise à la réouverture : déjà prévue à l'étape 6
- Évolution (étape 4, faite) : thème sombre par défaut, même si le téléphone est en clair ; choix Sombre/Clair dans Aa, mémorisé
- Correction (étape 5, faite) : son coupé par iOS (appel, Bluetooth perdu) : le signal d'éveil restait actif sans limite, il s'arrête maintenant après 10 min comme pour une pause normale
- Évolution (étape 7, faite avant la recette) : nouveau style ; nuit bleu pétrole, un seul accent ambré, police Manrope ; le mot récité s'avance et pivote en 3D en suivant la voix, la couleur passe comme une lumière ; mot entier animé, jamais lettre par lettre (ligatures) ; désactivé si l'iPhone demande moins d'animations
- ffmpeg-skill (montage vidéo) : examiné sur demande, inutile ici
- Correction (étape 7, faite) : sauts en remontant ; cause : hauteur des versets hors écran estimée (content-visibility), non compensée par Safari ; retiré ; l'écran ne suit plus la lecture si le verset lu n'est plus visible
- Correction (étape 7, faite) : 33:35 Alafasy, deux mots illuminés ensemble 9 s puis « walhâfidhîna » dit deux fois ; champ r des données = mot dit une première fois avant reprise ; confirmé par l'utilisateur
- Correction (étape 7, faite) : défilement saccadé sous le doigt pendant la lecture ; cause : chaque mot avait un calque pour l'effet 3D (12 232 sur Al-Baqara) ; désormais seuls les mots en mouvement (classes on et off) ; simulateur ralenti : 39 ms puis 2,7 ms par image ; plus d'écoute du toucher, seulement du défilement ; confirmé sur iPhone
- Évolution (faite, à confirmer) : traduction en 59 langues, QuranEnc, une par langue (Rowwad si possible), texte inchangé, source et version affichées ; scripts/translations.py CACHE puis --check ; data/langs.json et data/tr/LANGUE/N.json (101 Mo, chargés à la demande) ; français dans data/N.json ; langue absente sans réseau : français et message ; validé (feu vert pour la suite)
- Évolution (faite, à confirmer) : application en 8 langues (fr, en, ar, de, es, id, tr, ur) ; site/i18n/LANGUE.json (textes écrits par Claude, sans relecture humaine) et i18n.js (data-t, data-ta, data-tp) ; langue du téléphone à la première visite, sinon anglais ; personnes déjà là : français ; choix à l'accueil et dans Aa (recharge la page) ; ar et ur de droite à gauche, boutons de lecture inchangés ; arabe : phonétique et traduction masquées au départ ; demande dictée en français seulement
- Guide dans l'application (dialogue #guide, textes g1 à g7 de i18n, ouvert depuis l'accueil et Aa), à tenir à jour à chaque nouveauté ; accueil : méthode d'installation du téléphone, choix iPhone / Android pour aider quelqu'un d'autre
- Diffusion : pas de store (choix de l'utilisateur) ; site et raccourci
- Audio, réponse écrite de Quran.com le 02/01/2027 : lecture depuis leurs serveurs autorisée avec crédit à Quran Foundation et au récitateur (fait, dans les sources de Aa) ; téléchargements hors ligne autorisés dans le stockage privé de l'application, selon https://api-docs.quran.foundation/legal/developer-terms/ § 3.1 ; ne JAMAIS recopier les fichiers ailleurs. Vidéos sur les réseaux permises si Quran Foundation est créditée (§ 2.2). Reste à faire : tenir les téléchargements à jour par Content Sync au moins tous les 7 jours (compte développeur et clé secrète, donc pas depuis la page seule) ou obtenir une dispense ; faire confirmer qu'everyayah.com compte parmi leurs serveurs (l'API de Quran.com renvoie elle-même vers mirrors.quranicaudio.com/everyayah pour Al-Husary) ; page de confidentialité
- Retours d'un premier utilisateur (02/01/2027), étape 1 faite : étoile sur sourates et versets, récitateur gardé avec le favori, annulation de chaque effacement (favoris et hors ligne, jusqu'à la fermeture du panneau), tout supprimer, façon de répéter gardée en changeant de verset ou de sourate
- Étape 2 faite (02/01/2027) : onglet Juz (`data/juz.json`, Tanzil, identique à Quran.com), repère de juz sur le verset où il commence, recherche « juz 30 » ; mode voiture : récitateur, sourate (favoris en tête) et verset en gros boutons, visibles en pause seulement, sans lancer le son
- Étape 3 faite (02/01/2027) : tafsir Al-Mokhtasar replié sous chaque verset, 29 langues (`scripts/tafsir.py`, `data/tf`), chargé au premier toucher, suit la traduction sauf choix dans Aa. Absent en anglais, allemand et ourdou (ourdou : As-Sa‘di existe, plus long). Republication permise par QuranEnc (sans modification, éditeur, source, version) ; mais Al-Mokhtasar n'est pas dans leur liste officielle de téléchargement : à retirer s'ils le demandent
- Étape 4 faite (02/01/2027) : tajwid en couleurs, dans Aa, deux choix : « Hafs – simple » (au départ) et « Hafs – tajwid » (couleurs et légende) (`scripts/tajwid.py`, `data/tj`). Source choisie par l'utilisateur : Coran Tajweed (Dar al-Maarifah), par quran-tajweed (CC BY 4.0). Positions ramenées au texte Tanzil actuel (60 057 règles) ; comparées lettre à lettre au tajwid de Quran.com, écarts restants = façon de découper, aucune erreur trouvée. Validé par Ibra (règles et cas discutés)
- Tajwid complété (02/01/2027) d'après les photos du livre d'Ibra, « الموضح المفيد لأحكام التجويد » (p. 612-614 et 580-581 ; une seule couleur bleue, nom de la règle au-dessus) : izhar, hams, ra sakina lourd, badal, ‘iwad, idgham de lettres identiques, munfasil 2-4-5 à part, fin de verset = arrêt ; allongement naturel non marqué. Nos 12 couleurs sont gardées, le gris « muet » est en plus du livre. Tranché par Ibra : فرق 26:63 et ونذر sourate 54 lourds, يسر 89:4 léger comme son professeur, ة en fin de verset non coloré. م/ن sakina en toute fin de verset : non coloré
- Tajwid, technique : Chrome colore par balises dans les mots ; Safari par surlignage CSS (`CSS.highlights`, iOS 17.2+), qui ne peint rien sur un texte en `user-select:none` (d'où `.inked`). Rendu Safari vérifié avec WebKitGTK (apt : gir1.2-webkit2-4.1, python3-gi-cairo, xvfb, python3.12), en vidant son profil à chaque essai
- Reste à savoir : Warsh voulu ou non comme 2e lecture (autre texte, autres audios, autre numérotation : gros chantier)
- Vidéo TikTok n° 1 faite (02/01/2027), 22,8 s, 1080x1920, 60 i/s : verset 94:5 entendu 3 fois (Alafasy), 3 anneaux qui deviennent le logo, crédits à l'écran. Recette : scripts/video (srv.js sert l'app, shots.js les écrans, stage.html l'animation par render(t), fr.js les images, ffmpeg l'assemblage ; sons 94005/94006 d'EveryAyah placés à 0,6, 5,75, 10,9 et 15,95 s). L'utilisateur crée le compte @ayaloop et publie
- Phonétique anglaise : déduite de la française dans l'app (phon.js : ou/u, oû/û, ch/sh, dj/j), réversible sur les 77 429 mots ; réglage dans Aa, anglaise par défaut hors français
- Sens des noms de sourates : data/names.json (quran-cloud) en en, es, tr ; écartés : ur et id (coquilles), de et ar (absents)
- Nom : Ayaloop, adresse https://ayaloop.fr (OVH, acheté le 01/01/2027) ; zone DNS chez OVH vers GitHub Pages (4 A, 4 AAAA, www CNAME), mail contact@ayaloop.fr chez OVH ; site/CNAME relie l'adresse, ne pas le supprimer ; « Signaler une erreur » ouvre un mail prérempli ; ancienne adresse redirigée, ses favoris et téléchargements ne suivent pas ; environnement cloud « app-sourates »
- Évolution (faite, confirmée sur iPhone) : demande dictée par le micro du clavier dans la recherche (site/phrase.js, test phrase_test.mjs) : sourate, versets, répétitions, récitateur, puis un toucher pour lancer ; nombre de fois arrondi à 1, 3, 5 ou 10 ; pas de micro dans l'app (reconnaissance vocale peu sûre dans une app installée sur iPhone) ni de Siri (le verset demandé se perd à l'ouverture)
- Correction (faite, confirmée sur iPhone) : dictée coupée après 1,4 s, à chaque fois ; cause probable, non prouvée : audioSession « playback » et signal d'éveil gardent le son ; tout est libéré dès que la recherche est touchée (yieldSound), la lecture reprend à la fermeture ; si échec, faire essayer la dictée dans Notes et dans Safari avant tout autre changement
- Évolution (ouverture au public, faite) : accueil à la première visite seulement (site/welcome.js, test e2e_welcome.js), jamais dans l'app installée ; consigne selon iPhone, Android, ordinateur ou navigateur de réseau social ; Aa : « Aide et installation » et « Signaler une erreur » (ticket GitHub prérempli, compte GitHub nécessaire ; adresse mail dédiée à proposer) ; aperçu du lien partagé (og:)

## Backlog après V1
- Suivi mot à mot : 177 groupes de mots encore illuminés ensemble (voir R3)
- Volant et autoradio Bluetooth : à tester dès qu'une voiture compatible est disponible (voir R10)
- Comptage des visites (02/01/2027) : GoatCounter, compte `ayaloop` créé par l'utilisateur, chiffres sur ayaloop.goatcounter.com. `site/count.js` maison (pas leur script) : `/` = navigateur, `/icone` = ouverture depuis l'icône, `ajout-ecran-accueil` = 1re ouverture depuis l'icône, une fois par téléphone. Jamais les sourates ni les favoris. Mention dans les sources, 8 langues
- Évolution (02/01/2027) : en mode Mots, le premier et le dernier mot peuvent être dans deux versets (sel : mot a du verset v au mot b du verset z ; versets entiers au milieu) ; un toucher dans un autre verset étend donc la sélection au lieu de la recommencer, « Mots » la remet à zéro
- Correction (02/01/2027) : précédent/suivant (écran, écran verrouillé, volant) avancent par groupe de mots de même taille, sans dépasser le verset ; avant le premier mot, fin du verset d'avant. Cause : move() repassait toujours au verset entier

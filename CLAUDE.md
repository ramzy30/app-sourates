# App sourates : mémoriser le Coran par l'écoute en boucle
Mémoire du projet : ce fichier (règles) + docs/PLAN.md (état, décisions). Aucun autre document. Lire les deux avant d'agir.

## Utilisateur
- Pas développeur, tout au téléphone. Ne jamais lui demander un dossier, une commande ou un ordinateur. Répondre en français simple.
- Ne lui laisser AUCUNE action (choix du 31/12/2026) : GitHub, dossiers et publication sont faits par Claude. Seules exceptions : tester sur son téléphone, ou un réglage que GitHub réserve au propriétaire.
- Décider seul la technique ; ne poser une question que si la réponse change vraiment le produit.

## Produit
- Web app installable, vertical, téléphone seulement : iPhone Safari d'abord, puis Android Chrome. Sans compte ni serveur, hébergement gratuit.
- Priorité absolue : boucle précise lancée en 1 ou 2 gestes, qui tient écran verrouillé.
- V1 :
  1. 114 sourates, recherche (numéro, arabe, phonétique, français).
  2. Récitateurs : Alafasy, Abdul Basit murattal, Al-Husary ; en changer garde le passage.
  3. Boucle : verset (1 toucher), mots (premier puis dernier), plage de versets. Répétitions 3/5/10/infini, pause 0 à 5 s, vitesse 0,75/1/1,25, verset suivant après N.
  4. Trois lignes : arabe Uthmani, phonétique pour francophone, français. Les deux dernières masquables.
  5. Mot récité illuminé (arabe et phonétique) avec remplissage progressif ; traduction illuminée par verset.
  6. Mode voiture : sombre, très gros boutons (lecture/pause, précédent, suivant, boucle) ; Bluetooth, volant et écran verrouillé changent de verset ; rappeler de choisir le passage avant de démarrer.
  7. Reprise du dernier passage, favoris, téléchargement d'une sourate hors ligne.
- Hors V1 : comptes, statistiques, reconnaissance vocale, CarPlay, stores.

## Règle absolue : le texte
- Ne JAMAIS écrire, compléter ou corriger de mémoire un verset, sa phonétique ou sa traduction. Import par script depuis les sources du plan, citées dans l'app.
- Test obligatoire : 114 sourates, 6236 versets, aucun champ vide, cohérence mots/horodatages. Signaler toute anomalie, ne pas la masquer.
- Texte arabe Tanzil affiché tel quel, sans aucune modification.

## Technique
- Boucle : <audio loop> natif sur un extrait découpé en mémoire, pause incluse. Jamais fondée sur currentTime, un minuteur JS ou Web Audio en lecture. currentTime sert seulement à l'illumination. Exception : un signal Web Audio inaudible garde iOS éveillé pendant les pauses, il ne porte jamais la récitation.
- N répétitions : événement ended ; commandes : Media Session API.
- Arabe : ne jamais couper les ligatures. Remplissage par masque sur le mot, jamais un span par lettre.

## Design
- Calme, soigné, respectueux ; l'arabe est le héros (grande police coranique, interligne généreux). Une seule couleur d'accent, thèmes clair et sombre.
- Une main ; zones tactiles 48 px min, 72 px en mode voiture. Ni décoration cliché ni animation gratuite.

## Étapes
- Envoyer une notification (outil PushNotification) à chaque fois qu'un travail est fini ou qu'une réponse de l'utilisateur est attendue (demandé par lui).
- Une étape à la fois. En fin d'étape : vérifier, commit, mise en ligne, plan à jour, 5 lignes max sur quoi tester avec un lien, dire ce qui n'a pas pu être vérifié, conseiller une nouvelle session, attendre le feu vert.
- Étape 1 : si la boucle ne tient pas 5 min écran verrouillé sur son téléphone, stopper et proposer des options.

## Demandes en cours de route
Correction = contredit le cahier des charges ou ce qui marchait. Évolution = nouveau ou différent.
- Correction bloquante (boucle, audio, texte faux, plantage) : tout de suite. Sur l'étape en cours : dans l'étape. Mineure sur étape finie : groupée en fin d'étape. Élément qu'une étape future refera : reportée à celle-ci.
- Évolution touchant les fondations : avant l'étape suivante, plan ajusté. Liée à une étape à venir : intégrée à celle-ci. Autre : backlog après V1.
- Annoncer décision et raison en 2 lignes, noter dans le plan, puis agir. S'il insiste pour tout de suite : le faire en signalant le coût. Pour une correction, trouver la cause avant de modifier.

## Économie de tokens
- Ne jamais lire ni afficher en entier un fichier de données : scripts avec résumé. Chercher avant de lire, modifier de façon ciblée.
- Tests concernés seulement, suite complète en fin d'étape, sorties limitées aux erreurs.
- Pas de sous-agents, pas de code recopié dans les réponses, captures seulement pour valider un rendu.
- Après 2 échecs sur un même problème : s'arrêter et proposer 2 options.
- Ne jamais sauter une vérification du texte ou de la boucle. CLAUDE.md : 60 lignes max ; PLAN.md : une ligne par élément.

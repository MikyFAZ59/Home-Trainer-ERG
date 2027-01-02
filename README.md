# ClickRide
Création de fractionné sur home trainer (Wahoo KICKR CORE 2)

Cette application reprend à l’identique [Tapis-RUN-500](https://github.com/MikyFAZ59/Tapis-RUN-500) version 2.11, adaptée au home trainer : chaque étape définit une **puissance cible en watts**, appliquée par le home trainer en mode ERG, et une **cadence cible en tours par minute**, affichée et annoncée comme consigne. Il n’y a ni vitesse ni pente à piloter.

## Installation sur Android

Le dépôt contient une PWA installable déployée sur GitHub Pages : `https://mikyfaz59.github.io/Home-Trainer-ERG/`.

Sur la tablette Honor Pad 10, ouvrez cette adresse dans Chrome, puis choisissez **Installer l’application** sur la page ou **⋮ > Installer l’application** dans le menu du navigateur. L’installation nécessite la connexion HTTPS et le navigateur Chrome; l’application pourra ensuite être lancée depuis l’écran d’accueil en plein écran.

Le shell de l’application est mis en cache pour permettre son ouverture hors ligne. Les fonctions Bluetooth nécessitent toutefois une connexion avec les appareils et un navigateur qui les prend en charge.

Les séances, thème, home trainer mémorisé et historique sont stockés séparément de ceux de l’application tapis, même si les deux sont installées sur la même tablette. Les séances créées avec les versions précédentes de Home-Trainer-ERG sont reprises automatiquement.

## Connexion au home trainer

Sélectionnez le home trainer une première fois avec **Connecter le home trainer** et autorisez son accès Bluetooth. Aux démarrages suivants, l'application tente de retrouver ce home trainer autorisé et réessaie toutes les 10 secondes jusqu'à la connexion. La sélection manuelle reste disponible. Si l'autorisation a été supprimée, sélectionnez à nouveau le home trainer. Fermez les autres applications (Wahoo, Zwift…) qui pourraient déjà le contrôler.

La connexion utilise le protocole Bluetooth FTMS : l’application lit la puissance, la cadence et la vitesse transmises par le home trainer. **La compatibilité réelle n’a pas encore été vérifiée sur un KICKR CORE 2** : les échanges ont été testés avec un home trainer simulé.

La reconnexion automatique nécessite un navigateur compatible avec `Bluetooth.getDevices()` et le stockage local ; sinon, utilisez le bouton de connexion. Les navigateurs peuvent suspendre ou ralentir les tentatives lorsque l'application est en arrière-plan.

Sur l'accueil, la pastille de chaque appareil est verte lorsqu'il est connecté et rouge sinon. Touchez une pastille pour afficher le détail de son état ou d'une erreur.

Dans **Paramètres de séance**, choisissez le thème sombre (par défaut), clair ou automatique selon l'appareil. Le choix est conservé sur cet appareil.

Sur l'accueil, **Plein écran** agrandit l'application dans les navigateurs compatibles ; l'application installée demande déjà ce mode au lancement. Choisissez **Démarrer en auto** pour piloter le home trainer en mode ERG : l’application en prend le contrôle, envoie la puissance cible de chaque étape, le met en pause avec la séance et lui envoie une commande d'arrêt en fin de séance. Une étape à 0 W est une étape en roue libre : la résistance est relâchée. Le pilotage nécessite un home trainer connecté acceptant les commandes. Avec **Démarrer en manuel**, l’application ne pilote pas le home trainer : vous réglez la résistance vous-même ; les mesures reçues restent disponibles.

En mode ERG, si la cadence chute fortement, la résistance devient très dure : utilisez **Pause** avant d’arrêter de pédaler. Si une commande est refusée ou si la connexion est perdue, un message s’affiche : vérifiez alors la résistance directement sur le home trainer.

Sans séance sélectionnée, **Démarrer en manuel** lance une **séance libre** sans programme ni durée cible : la séance démarre directement à 80 W, envoyés aussitôt au home trainer connecté acceptant les commandes Bluetooth, sans choix de départ ni compte à rebours. Le bloc **Puissance** n’affiche que la puissance demandée ; les boutons **−** et **+** placés de chaque côté baissent ou augmentent la puissance par paliers de 5 W (de 0 à 1 800 W) ; seule la dernière valeur est envoyée, environ 0,4 s après le dernier appui. Touchez la valeur pour saisir directement la puissance souhaitée (de 0 à 1 800 W) ; elle est envoyée dès la validation. Le zoom de l’écran est désactivé pour que les appuis rapides sur − et + ne l’agrandissent pas. Le chrono ne démarre qu’au premier coup de pédale (« Début de séance » si les annonces vocales sont activées), puis ne tourne que pendant le pédalage : il s’arrête dès que la cadence passe sous 15 tr/min (ou, si le home trainer ne transmet pas de cadence, dès que la puissance passe sous 20 W) et repart quand vous pédalez à nouveau. Les arrêts ne comptent ni dans le temps, ni dans la distance, ni dans le travail. Une séance libre terminée sans aucun pédalage n’est pas enregistrée. L'application indique si la commande n'est pas confirmée et affiche les mesures réellement reçues. Le graphique se construit à partir des mesures reçues. L'application enregistre le temps, la puissance, la cadence, le travail calculé à partir de la puissance reçue, la distance calculée à partir de la vitesse reçue et, si connecté, le cardio. Si le home trainer ne transmet plus de mesures, le chrono s’arrête comme à l’arrêt du pédalage ; en cas de mesure partielle, le chronomètre continue et un avertissement signale que le travail ou la distance est incomplet. La séance est enregistrée dans l'historique et peut être exportée en TCX. Cliquez à nouveau sur la séance sélectionnée pour la désélectionner ; un brouillon non enregistré est conservé sur l'appareil.

Si la réponse Bluetooth à une commande de puissance manque ou qu'une écriture échoue, vérifiez la résistance du home trainer : la commande a pu être appliquée malgré l'erreur. L'application demande alors de reconnecter le home trainer avant une nouvelle commande. Une commande explicitement refusée peut être tentée à nouveau.

Pendant la séance, l’écran tient sur une seule page, sans défilement, en portrait comme en paysage (téléphone ou tablette).

Les durées s'affichent en minutes et secondes, puis en heures, minutes et secondes à partir d'une heure.

Sans home trainer connecté, les démarrages auto et manuel affichent une simulation signalée à l'écran. Pour une séance programmée, la puissance suit le programme ; pour une séance libre, la puissance choisie reste constante sauf si vous la modifiez dans l'écran de choix. La simulation n'envoie aucune commande, même si le home trainer se reconnecte pendant l'aperçu. Elle n'est pas enregistrée dans l'historique, mais elle peut être partagée en FIT ou en TCX depuis le bilan ; le nom du fichier se termine alors par `-simulation`.

## Export et import des séances

Dans **Choisir une séance**, **Exporter** télécharge le programme affiché au format XML, y compris les modifications non enregistrées. Le fichier peut être réimporté avec **Importer** ; il conserve le nom de la séance ainsi que les types, noms, durées, puissances et cadences de ses étapes. Chaque étape doit avoir une durée supérieure à zéro. Les fichiers de séance tapis (vitesse et pente) ne sont pas acceptés.

## Gérer les séances

Sur l'accueil, choisissez une séance pour voir son profil (puissance cible, travail cumulé et cadence cible) et la démarrer, ou utilisez **Nouvelle séance** : un échauffement de 5 minutes à 120 W et 85 tr/min est ajouté automatiquement. L'éditeur regroupe le nom, les étapes et les intervalles ; **Modifier** permet de le rouvrir. Enregistrez la séance pour la conserver dans la bibliothèque. **Retour à l’accueil** demande confirmation si des modifications ne sont pas enregistrées. Pour renommer une séance, choisissez **Modifier**, changez son nom et enregistrez. Deux séances ne peuvent pas porter le même nom. **Supprimer** supprime la séance sélectionnée après confirmation.

Chaque étape possède un type : **Échauffement**, **Effort**, **Récupération** ou **Retour au calme**, une puissance cible en watts et une cadence cible (0 = pas de consigne). Les noms connus des anciennes séances et des fichiers XML sont reconnus automatiquement. Les autres étapes sont indiquées « À classer » : choisissez leur type avant de démarrer et enregistrez la séance pour conserver ce classement.

Pendant une séance programmée (auto ou manuelle), le chrono et l’étape en cours s’arrêtent aussi dès que vous ne pédalez plus et reprennent avec le pédalage , y compris si le home trainer reste connecté sans plus rien transmettre. Si la connexion est perdue en plein effort, le programme continue ; si le chrono était déjà en pause, il y reste. En simulation, le chrono n’est jamais mis en pause automatiquement. La vignette de l’étape actuelle affiche la puissance et la cadence cibles, et la vignette **Home trainer** affiche en grand la puissance, la cadence et la vitesse mesurées. La fréquence cardiaque se trace en rouge en temps réel sur le profil de la séance. Son échelle s'adapte aux valeurs enregistrées ; la barre blanche indique la position dans la séance.

Dans l'éditeur, le panneau **Programme** regroupe les étapes et l'ajout d'intervalles. Le bouton de démarrage se trouve sous la visualisation de la séance. Les annonces vocales se règlent dans **Paramètres de séance** ; elles indiquent la puissance et la cadence du prochain segment, 10 secondes avant par défaut.

Au démarrage, aucune séance n'est sélectionnée. Il n'y a plus de brouillon : si vous quittez l'éditeur (**Retour à l'accueil**) ou désélectionnez une séance alors que des modifications ne sont pas enregistrées, l'application demande confirmation avant de les abandonner. Les modifications du programme doivent être enregistrées pour mettre à jour la séance dans la bibliothèque.

## Historique et bilan des efforts

Chaque séance terminée est enregistrée dans l'historique de cet appareil, sans synchronisation entre appareils. Les performances affichées en fin de séance et dans l'historique concernent uniquement les étapes **Effort** : durée et distance réalisées, puissance et cadence moyennes, fréquence cardiaque moyenne et maximale. La puissance cible est utilisée si le home trainer ne transmet pas de mesure ; les valeurs absentes sont indiquées par « — ». Le graphique et l'export TCX conservent la séance complète.

Dans le bilan, **Partager en FIT** ou **Partager en TCX** ouvre sur iPhone et iPad le menu de partage avec le fichier choisi, si le navigateur le permet, puis propose d’ouvrir la page d’import de Garmin Connect ou de Strava (l’appli Garmin Connect n’apparaît pas dans ce menu). Le bouton de téléchargement est alors masqué. Ailleurs, notamment sur Android où Chrome refuse de partager les fichiers FIT et TCX, le bouton télécharge le fichier puis propose d’ouvrir la page d’import de Strava ou de Garmin Connect.

Le fichier TCX est une activité vélo (« Biking ») avec puissance, cadence, vitesse, distance et fréquence cardiaque, à importer dans Garmin Connect ou Strava.

Pour supprimer une séance de l'historique, ouvrez son détail puis choisissez **Supprimer de l'historique** et confirmez. Le programme enregistré dans la bibliothèque n'est pas supprimé.

Si l'enregistrement de l'historique échoue, réessayez depuis la synthèse avant de démarrer une autre séance. L'historique est perdu si les données du navigateur sont effacées.

## Vérification

Avec Node.js : `node --test tests/*.cjs`. Les tests simulent les échanges Bluetooth ; ils ne remplacent pas un essai sur le home trainer.

## Versions

La version actuelle est ClickRide 1.43. Les graphiques cardiaques utilisent une échelle démarrant à 80 bpm et se terminant 20 bpm au-dessus de la fréquence maximale relevée.

## Projet Android

Le dossier `android/` contient le projet TWA (Trusted Web Activity) pour le paquet `com.mikyfaz59.clickride`, construit sur le même modèle que ClickRun. Il ouvre `https://mikyfaz59.github.io/Home-Trainer-ERG/` dans un navigateur Android compatible. Il ne contient aucune clé de signature.

La construction nécessite JDK 17 et les outils Android (SDK et plateforme API 36). Depuis `android/`, `./gradlew assembleDebug` construit une version de test et `./gradlew bundleRelease` un bundle de production non signé ; la clé de publication doit rester hors du dépôt.

Le workflow manuel **Build Android debug** produit un APK de test (`ClickRide-debug`) en tant qu'artefact GitHub Actions, conservé 7 jours.

Pour que l'application s'ouvre sans barre de navigateur, le site racine `MikyFAZ59.github.io` doit publier dans `/.well-known/assetlinks.json` une entrée pour `com.mikyfaz59.clickride` avec l'empreinte SHA-256 du certificat (celle de l'APK de test, puis celle de Play App Signing pour la version Google Play).

## Profils et zones de fréquence cardiaque

Le bouton « Profil » de l’accueil ouvre l’écran des profils : nom, FC max, FC repos, FC au seuil lactique et méthode de calcul des zones (manuel en bpm, % FC max, % réserve de FC ou % FC au seuil lactique, avec pourcentages modifiables) pour les 5 zones (échauffement, facile, tempo, seuil, max), avec les couleurs Garmin (blanc, bleu, vert, orange, rouge). Une case permet de choisir le profil appliqué à chaque démarrage ; le profil « Invité » n’est jamais conservé. La couleur de la zone est reprise sur le chiffre de FC pendant la séance, sur la courbe en direct et sur la courbe du bilan. Les courbes sont lissées (lissage exponentiel) ; les mesures brutes restent celles exportées en TCX et FIT.


Chaque profil enregistré peut avoir une **photo** : on la choisit dans la galerie ou on la prend avec l’appareil photo de la tablette (bouton « Selfie » pour la caméra frontale). Elle est recadrée en carré, réduite à 256 px et conservée uniquement sur l’appareil, avec le profil. Sans photo, l’initiale du nom s’affiche sur une pastille colorée. La photo apparaît dans la liste des profils, dans l’éditeur et sur le bouton « Profil » de l’accueil ; le profil « Invité » n’en a pas.


## Séance pilotée : segments

Le segment en cours s'affiche en grand (chrono, valeurs cibles), le segment suivant en petit. À 10 secondes de la fin, le segment en cours devient petit avec son temps restant, et le suivant passe en grand en clignotant avec « Commence dans N s ». Au changement de segment, tout remonte et le nouveau segment suivant apparaît en bas. Les segments de 12 secondes ou moins gardent l'affichage normal.

## Type de séance

Chaque séance a un type, choisi dans l'éditeur : Récupération, Endurance, Tempo, Seuil, PMA, Sprint, Force ou Autre (par défaut). Sa couleur et son nom s'affichent sur la carte de la séance. Il est conservé dans l'export et l'import XML.

## Sauvegarde, récupération et copie

La roue dentée, en haut à droite de l'accueil, ouvre la page Réglages : profils, import et export de séances, sauvegarde, affichage et numéro de version. **Sauvegarder mes données** crée un fichier JSON avec les séances, l'historique et les profils (photos comprises), à conserver hors de la tablette. **Restaurer une sauvegarde** ajoute ce qui manque sans rien remplacer. Pendant une séance réelle, une copie de secours est enregistrée toutes les 10 secondes ; si l'application s'arrête, elle propose au redémarrage d'enregistrer la séance interrompue dans l'historique (elle ne relance pas l'appareil). **Dupliquer** ouvre une copie de la séance sélectionnée dans l'éditeur ; elle n'est ajoutée qu'après **Enregistrer la séance**.

## Séance similaire

Depuis une séance sélectionnée ou le détail d'une séance de l'historique, **Séance similaire** propose une variante : difficulté de −10 à +10 %, durée ou puissance, et forme du fractionné (identique, plus court, plus long, pyramide). Échauffement et retour au calme sont conservés. Le pourcentage s'applique tel quel au temps d'effort ; les autres réglages varient moins, car ils pèsent davantage. C'est une estimation.

## Unités

**Réglages > Langue et affichage > Unités** choisit entre métrique et impérial. Seul l'affichage change : les séances, les fichiers XML, TCX et FIT restent en unités métriques.

## Langue

**Réglages > Langue et affichage** choisit français ou anglais, annonces vocales comprises. Le code reste écrit en français ; le dictionnaire `EN_TEXT` d'`index.html` donne l'anglais. `tests/i18n.test.cjs` échoue si un texte n'a pas de traduction. Les noms saisis par l'utilisateur ne sont pas traduits.

## Thèmes de couleur

**Réglages > Langue et affichage > Thème de couleur** : Original (par défaut), Moderne, Contrasté, Dynamique, Sobre, chacun en sombre et en clair. Le choix pose `data-palette` sur `<html>` ; les règles sont à la fin de la feuille de style, rien ne change pour Original. Les couleurs des zones cardiaques et des types de séance sont communes à tous les thèmes.

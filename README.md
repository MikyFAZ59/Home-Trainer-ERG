# Home-Trainer-ERG
Création de fractionné sur home trainer (Wahoo KICKR CORE 2)

Cette application est une copie de [Tapis-RUN-500](https://github.com/MikyFAZ59/Tapis-RUN-500) adaptée au home trainer : le fonctionnement est le même, mais chaque étape définit une **puissance cible (W)**, appliquée par le home trainer en mode ERG, et une **cadence cible (tr/min)** à suivre. Il n’y a pas de vitesse ni de pente.

## Installation sur Android

Le dépôt contient une PWA installable déployée sur GitHub Pages : `https://mikyfaz59.github.io/Home-Trainer-ERG/`.

Sur la tablette Honor Pad 10, ouvrez cette adresse dans Chrome, puis choisissez **Installer l’application** sur la page ou **⋮ > Installer l’application** dans le menu du navigateur. L’installation nécessite la connexion HTTPS et le navigateur Chrome ; l’application pourra ensuite être lancée depuis l’écran d’accueil en plein écran.

Le shell de l’application est mis en cache pour permettre son ouverture hors ligne. Les fonctions Bluetooth nécessitent toutefois une connexion avec les appareils et un navigateur qui les prend en charge.

Les séances, brouillons et résultats sont stockés séparément de ceux de l’application tapis, même si les deux sont installées sur la même tablette. Les séances enregistrées avec l’ancienne version de Home-Trainer-ERG sont reprises automatiquement au premier lancement.

## Home trainer

**Connecter le home trainer** se connecte en Bluetooth FTMS (service Fitness Machine). L’application lit la puissance, la cadence et la vitesse envoyées par le home trainer.

Avec **Piloter la puissance automatiquement (mode ERG)**, l’application prend le contrôle du home trainer, envoie la puissance cible de chaque étape, met le home trainer en pause avec la séance et lui envoie un arrêt à la fin. Une étape à 0 W est une étape en roue libre : la résistance est relâchée. La cadence cible est une consigne affichée et annoncée ; elle ne pilote pas le home trainer. Une cadence à 0 signifie « pas de consigne ».

En mode ERG, si la cadence chute fortement (arrêt de pédalage, sprint raté), la résistance devient très dure : utilisez **Pause** avant d’arrêter de pédaler. Si une commande est refusée ou si la connexion est perdue, un message s’affiche : vérifiez alors la résistance directement sur le home trainer.

Fermez les autres applications (Wahoo, Zwift…) qui pourraient déjà contrôler le home trainer. **La compatibilité réelle n’a pas encore été vérifiée sur un KICKR CORE 2** : les échanges Bluetooth ont été testés avec un home trainer simulé.

## Export et import des séances

Dans **Choisir une séance**, **Exporter XML** télécharge le programme affiché, y compris les modifications non enregistrées. Le fichier peut être réimporté avec **Importer XML** ; il conserve le nom de la séance et les noms, durées, puissances et cadences de ses étapes. Chaque étape doit avoir une durée supérieure à zéro. Les fichiers de séance tapis (vitesse et pente) ne sont pas acceptés.

## Gérer les séances

Au démarrage, aucune séance n'est sélectionnée. Choisissez une séance enregistrée ou utilisez **Nouvelle séance**, puis ajoutez ou modifiez les étapes et enregistrez. Pour renommer une séance sélectionnée, choisissez **Renommer**, modifiez son nom et enregistrez. Deux séances ne peuvent pas porter le même nom. **Supprimer la séance** supprime la séance sélectionnée après confirmation.

Le panneau **Programme** est replié par défaut ; dépliez-le pour modifier les étapes ou ajouter des intervalles. Le bouton de démarrage se trouve sous la visualisation de la séance.

Le dernier programme en cours de modification peut être récupéré avec **Reprendre le dernier programme**. Les modifications du programme doivent être enregistrées pour mettre à jour la séance dans la bibliothèque.

## Fin de séance et export TCX

L’écran de fin affiche le temps, la distance (vitesse transmise par le home trainer), le travail en kJ, la puissance moyenne et maximale, la cadence moyenne et la fréquence cardiaque. **Télécharger le fichier TCX** produit une activité vélo (« Biking ») avec puissance, cadence, vitesse, distance et fréquence cardiaque, à importer dans Garmin Connect ou Strava.

## Versions

La version actuelle est la 1.0, issue de la version 1.16 de Tapis-RUN-500.

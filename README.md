# Home Trainer ERG

Séances de vélo en fractionné dans le navigateur, inspirées de [Tapis-RUN-500](https://github.com/MikyFAZ59/Tapis-RUN-500). Aucune application Android à installer.

## Utilisation

1. Ouvrir la page `index.html` depuis un serveur HTTPS, ou depuis `http://localhost:8000` après avoir lancé `python3 -m http.server 8000` dans ce dossier. Ne pas ouvrir le fichier directement.
2. Dans Chrome ou Edge sur un appareil prenant en charge Web Bluetooth, alimenter le home trainer et choisir **Connecter le home trainer**. Fermer les autres logiciels qui pourraient en avoir le contrôle.
3. Créer ou charger une séance, régler les durées, puissances et éventuelles cadences cibles, puis démarrer. Les changements de puissance sont envoyés automatiquement en mode ERG ; la cadence est une indication à suivre, elle ne pilote pas le vélo. Pour pédaler sans programme, démarrer une séance libre avec une puissance de départ et modifier la cible pendant la sortie.
4. Utiliser **Pause**, **Étape suivante** ou **Terminer** pendant la séance. Si une commande est refusée, si la connexion est perdue ou si l'arrêt n'est pas confirmé, vérifier directement la résistance du home trainer.
5. Connecter séparément une ceinture cardio Bluetooth compatible pour afficher la fréquence cardiaque. La mesure disparaît si elle devient périmée ou si la ceinture se déconnecte.

Les séances sont enregistrées dans le stockage local du navigateur, sur l'appareil utilisé. L'import et l'export XML permettent de les transférer ou de les sauvegarder ; leur format est propre à ce projet et différent du format tapis. Les modifications importées doivent être enregistrées.

## Compatibilité et précautions

Le projet vise le Wahoo KICKR CORE 2 via Bluetooth FTMS : données Indoor Bike (puissance et cadence lorsqu'elles sont fournies) et commandes de puissance cible. **La compatibilité réelle n'a pas été vérifiée sur un KICKR CORE 2.** Le home trainer doit accepter la prise de contrôle, le réglage de puissance ainsi que les commandes démarrer, pause et arrêt FTMS ; tout refus est affiché. La présence d'un appareil dans la liste Bluetooth ne garantit pas sa compatibilité.

Web Bluetooth n'est pas disponible dans tous les navigateurs ni sur toutes les plateformes, notamment Safari sur iOS. Le Bluetooth nécessite une page HTTPS ou localhost. Une page hébergée sur GitHub Pages doit être activée séparément ; la disponibilité de Pages pour un dépôt privé dépend de l'offre GitHub.

Gardez la page ouverte et l'appareil éveillé pendant la séance : la mise en veille, le changement d'onglet ou la perte de connexion peuvent retarder les changements de consigne. Les mesures périmées disparaissent après cinq secondes. La page ne contrôle pas un arrêt d'urgence physique : arrêtez de pédaler ou utilisez les commandes du matériel si nécessaire.

## Vérification du protocole

Avec Node.js : `node --test`. Les tests simulent les messages Bluetooth ; ils ne remplacent pas un essai sur le matériel.

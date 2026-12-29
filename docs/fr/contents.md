# Documentation de Life and Logic BBS

> Traduction du [texte anglais](../README.md). En cas de différence, l’anglais fait foi.

![La couverture du guide du propriétaire, avec un ordinateur compact des années 1990 qui montre le BBS](pictures/cover.png)

Choisissez la ligne qui vous ressemble. Chaque guide commence par le début et mène au suivant. Les huit pages de ce dossier sont en français et les autres sont en anglais.

| Vous voulez | Lisez |
|---|---|
| Voir le BBS pour la première fois | [Faire fonctionner le BBS sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur) |
| Mettre un BBS en ligne et vous découvrez Cloudflare | [Votre propre BBS étape par étape](cloudflare.md) |
| Comprendre ce qui se passe derrière les fenêtres | [Comment fonctionne le BBS](how-it-works.md) |
| Lire les graphiques et savoir quoi en faire | [Télémétrie](telemetry.md) |
| Vous occuper d’un BBS au jour le jour | [Le guide de l’exploitant](operator.md) |
| Retrouver une commande | [Aide-mémoire](cheat-sheet.md) |
| Chercher un mot | [Glossaire](glossary.md) |
| Avoir les guides dans une autre langue | [Traduire les guides](../translating.md) |
| Changer le code | [Architecture](../architecture.md), puis [l’index des secteurs](../areas/README.md) |

Le reste de cette page donne la liste de tous les documents.

## Utiliser et faire fonctionner le BBS

| Document | Lecteur | Par où commencer |
|---|---|---|
| [Guide du projet](README.md) | Un membre qui vient pour la première fois | Connectez-vous et lisez la réponse dans Harbour Watch. |
| [Histoire](../history.md) | Un lecteur qui connaît les anciens BBS | Suivez le passage de la ligne téléphonique au Bureau. |
| [Fonctions de la version 1](../features.md) | Un membre ou un testeur | Trouvez la fenêtre, le numéro de la fonction et sa vérification. |
| [Feuille de route](../../ROADMAP.md) | Une personne qui planifie | Cherchez une demande par secteur et par numéro. |
| [Votre propre BBS étape par étape](cloudflare.md) | Une personne qui découvre Cloudflare | Lisez ce que cela coûte, puis suivez les dix étapes. |
| [Comment fonctionne le BBS](how-it-works.md) | Tout le monde | Regardez les quatre sortes de personnes, puis suivez un message. |
| [Télémétrie](telemetry.md) | Un exploitant | Ouvrez la page Requêtes à côté de l’image numérotée. |
| [Aide-mémoire](cheat-sheet.md) | Toute personne qui tape les commandes | Trouvez la ligne qui dit ce que vous voulez faire. |
| [Traduire les guides](../translating.md) | Un traducteur, avec un modèle d’OpenAI | Fixez la liste des mots, puis essayez une page. |
| [Glossaire](glossary.md) | Tout le monde | Cherchez le mot qui vous a arrêté. |
| [Guide de l’exploitant](operator.md) | Un exploitant | Comparez les réglages de votre ordinateur, de l’essai et du BBS en service avant une mise en ligne. |
| [Sécurité](../../SECURITY.md) | Une personne qui signale un défaut ou qui entretient le code | Signalez un défaut en privé ou vérifiez l’accès aux services. |
| [Données](../data.md) | Un membre ou une personne qui examine la confidentialité | Trouvez une donnée conservée, puis vérifiez ce qui survit à une suppression. |
| [Capacité](../capacity.md) | Un exploitant qui estime la demande | Comparez la journée supposée avec votre utilisation avant de lire l’estimation mensuelle. |

## Changer le BBS

| Document | Lecteur | Par où commencer |
|---|---|---|
| [Architecture](../architecture.md) | Un développeur | Trouvez qui écrit un enregistrement et suivez une requête. |
| [Index des secteurs](../areas/README.md) | Un contributeur au code | Associez la fenêtre à l’un des 16 guides et trouvez les fichiers partagés. |
| [Contribuer](../../CONTRIBUTING.md) | Un contributeur au code | Suivez le changement d’un brouillon et choisissez les vérifications. |
| [Trousse de la page](../../workers/bbs/app/kit/README.md) | L’auteur d’un écran | Commencez par l’exemple de la Boîte aux lettres. |
| [Apparences](../../workers/bbs/app/looks/README.md) | Un designer | Vérifiez l’ordre des feuilles de style et la scène. |
| [Crédits des dessins](../../ART.md) | Une personne qui publie | Vérifiez les dessins, les caractères et les licences. |
| [Commandes des dessins](../../tools/art/README.md) | Un artiste | Vérifiez les originaux nécessaires avant de tout reconstruire. |
| [Sources des dessins](../../tools/art/PROVENANCE.md) | Une personne qui entretient le code | Retracez les planches, les corrections et les images qui en sont tirées. |
| [Formulaire de défaut](../../.github/ISSUE_TEMPLATE/fault.md) | Une personne qui signale un défaut | Donnez les étapes et les résultats, sans renseignements personnels. |
| [Formulaire de fonction](../../.github/ISSUE_TEMPLATE/feature.md) | Une personne qui fait une demande | Décrivez la tâche et le résultat dont vous avez besoin. |
| [Demande de fusion (pull request)](../../.github/pull_request_template.md) | Un contributeur au code ou un réviseur | Nommez le changement et notez les vérifications. |

## Les guides des secteurs

Chaque guide suit une action, pour la personne qui la modifie.

| Lecteur | Guide et première action |
|---|---|
| Développeur des comptes | [Connectez-vous](../areas/sign.md) avec un lien reçu par courriel ou [retracez le reçu d’un compte](../areas/leave.md). |
| Auteur de pages | [Ouvrez une adresse publique](../areas/public.md), [enregistrez un réglage du Bureau](../areas/desk.md) ou [trouvez le texte de l’Aide](../areas/words.md). |
| Développeur qui travaille sur les données partagées | [Associez une requête typée](../areas/shapes.md) ou [suivez une mise à jour de l’arbre](../areas/board.md). |
| Responsable du code des discussions | [Vérifiez les droits d’un babillard](../areas/conf.md), [envoyez une lettre](../areas/mail.md) ou [reconnectez-vous au clavardage](../areas/chat.md). |
| Développeur des outils des membres | [Ouvrez un profil](../areas/people.md), [répondez à une invitation](../areas/dates.md) ou [cherchez un message](../areas/search.md). |
| Développeur des fichiers ou du portail | [Joignez une photo](../areas/files.md) ou [connectez un agent](../areas/agent.md). |
| Développeur de la console | [Lisez un graphique de la télémétrie](../areas/ops.md). |

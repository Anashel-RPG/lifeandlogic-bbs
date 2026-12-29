# Life and Logic BBS

> Traduction du [texte anglais](../../README.md). Si les deux textes diffèrent, suivez le texte anglais.

![Un ordinateur des années 1990 qui affiche le Bureau de Life and Logic BBS, sur la couverture du guide du propriétaire](pictures/cover.png)

## Ce que c’est

Life and Logic BBS est un babillard électronique dans le style des années 1990, qui fonctionne dans un navigateur Web. Les membres y ont un Bureau avec leur courrier, des discussions, des salons de clavardage, un calendrier partagé, un répertoire des membres et une bibliothèque de fichiers. Vous déplacez les fenêtres avec la souris et vous double-cliquez sur les icônes pour les ouvrir, comme sur un ordinateur de cette époque.

![Le Bureau d’Alex Grant. Des drapeaux rouges signalent le courrier, les discussions et les nouvelles qu’Alex n’a pas encore lus](pictures/screen-desktop.png)

Tout le monde peut lire les discussions publiques sans compte. Pour écrire, vous donnez votre adresse courriel et vous ouvrez le lien de connexion que le BBS vous envoie. Il n’y a pas de mot de passe à retenir.

- **Participer aux discussions.** Les discussions se passent dans des babillards. La personne responsable d’un babillard décide qui peut le lire, qui peut y écrire et qui approuve les messages.
- **Envoyer des messages privés.** L’Historique vous indique quand chaque personne a ouvert votre message. Si vous l’avez envoyé par erreur, Annuler l’envoi le reprend à tous ceux qui ne l’ont pas classé dans un dossier.
- **Créer votre propre BBS.** Chaque membre peut ouvrir un BBS plus petit à l’intérieur du BBS principal, avec sa page d’accueil, son apparence et ses babillards, et décider qui peut s’y joindre.
- **L’utiliser où vous voulez.** Le BBS fonctionne sur un téléphone, avec le clavier seul, et en français, en anglais ou en coréen. Si vous perdez la connexion, vous pouvez encore lire les pages que votre navigateur a enregistrées.
- **Repartir avec vos données.** Vous pouvez télécharger une copie de votre compte et vous pouvez le supprimer. [Quelques données restent après une suppression](../data.md#what-stays) (en anglais).

Vous pouvez aussi héberger tout le BBS pour votre propre communauté. Il fonctionne chez [Cloudflare](https://www.cloudflare.com), une entreprise qui héberge des sites Web et des programmes, et vous n’avez donc pas besoin d’un serveur à la maison. Un petit BBS devrait coûter environ 5 $ par mois, plus le nom de domaine.

## Trouver le bon guide

| Ce que vous voulez faire | Où aller |
|---|---|
| Essayer le BBS | [Faites-le fonctionner sur votre ordinateur](#faire-fonctionner-le-bbs-sur-votre-ordinateur), avec des membres et des messages d’exemple. C’est gratuit et vous n’avez pas besoin d’un compte Cloudflare. |
| Héberger un BBS pour la première fois | [Votre propre BBS, étape par étape](cloudflare.md). En dix étapes, vous reliez un domaine, vous essayez votre BBS et vous l’ouvrez aux membres. |
| Comprendre comment il fonctionne | [Comment fonctionne le BBS](how-it-works.md) suit un message à partir du moment où quelqu’un clique sur Envoyer. |
| Vous occuper d’un BBS au quotidien | [Le guide de l’exploitant](operator.md) traite des membres, des signalements, des sauvegardes et des mises à jour. |
| Vérifier les erreurs, la vitesse et l’espace utilisé | [Télémétrie](telemetry.md) explique chaque graphique et ce qu’il faut faire quand un chiffre semble faux. |
| Modifier le code | Commencez par [l’architecture](../architecture.md), puis trouvez les fichiers de chaque fonction dans [les guides par secteur](../areas/README.md) (en anglais). |
| Traduire les guides | [Le guide de traduction](../translating.md) (en anglais) contient les consignes à donner à un modèle d’OpenAI et une liste de vérification pour la personne qui relit son travail. |
| Retrouver une commande | [L’aide-mémoire](cheat-sheet.md) les réunit toutes sur une page. |
| Chercher le sens d’un mot | [Le glossaire](glossary.md) |

[L’index de la documentation](contents.md) donne la liste de toutes les pages.

## Faire fonctionner le BBS sur votre ordinateur

Installez [Node.js](https://nodejs.org) 24 et [Git](https://git-scm.com). Les deux sont gratuits. Ouvrez ensuite Terminal sur un Mac, ou PowerShell sous Windows, et lancez ces commandes une à la fois.

```
git clone https://github.com/Anashel-RPG/lifeandlogic-bbs.git board
cd board
npm ci
node tools/practice.mjs
```

Les deux premières commandes copient le projet dans un dossier nommé `board` et vous y amènent. `npm ci` installe les modules dont il a besoin. La dernière commande démarre un BBS d’essai sur votre ordinateur, avec des membres et des discussions d’exemple.

### Lire une discussion

1. Laissez le terminal ouvert. Copiez l’adresse qui suit le mot `Open` et collez-la dans votre navigateur. Le navigateur vous avertit qu’il ne reconnaît pas le certificat, parce que le BBS d’essai l’a créé lui-même sur votre ordinateur. Acceptez cet avertissement pour cette adresse `localhost` seulement.
2. Cliquez sur **Se connecter…**, entrez `alex@example.test` et cliquez sur **Envoyer le lien**.
3. Retournez au terminal, où le BBS d’essai affiche ses courriels. Ouvrez le lien de connexion dans le même navigateur. Si aucun lien ne paraît, la fenêtre de connexion vous dit quand vous pourrez en demander un autre.
4. Double-cliquez sur **Babillards**, puis sur **Harbour Watch**. Ouvrez « Beacon test schedule », une question de Jo Park, un des membres d’exemple. La réponse de Mara Chen est juste en dessous. Cliquez sur le crayon pour écrire votre propre message.
5. Pour obtenir de l’aide avec les autres fenêtres, choisissez **Aide → Guide d’utilisation**. Pour vous connecter au nom d’un autre membre, choisissez d’abord **Fichier → Se déconnecter**.

![Le babillard Harbour Watch, avec la liste des messages à gauche et la question de Jo Park ouverte à droite](pictures/screen-conference.png)

| Adresse d’exemple | Membre |
|---|---|
| `operator@example.test` | Night Desk, l’exploitant. Ce compte peut ouvrir **Services → Console de l’exploitant**. |
| `alex@example.test` | Alex Grant |
| `mara@example.test` | Mara Chen |
| `jon@example.test` | Jon Bell |
| `jo@example.test` | Jo Park |
| `lea@example.test` | Lea Klein |

Appuyez sur Ctrl+C dans le terminal pour arrêter le BBS. Ses fichiers sont alors supprimés et vous repartez à neuf chaque fois.

Deux options peuvent vous aider. `node tools/practice.mjs --empty` démarre un BBS sans membres ni messages, où vous pouvez vous inscrire avec n’importe quelle adresse et où `operator@example.test` est encore l’exploitant. `node tools/practice.mjs --port 8443` vous permet de choisir le port.

## Héberger votre propre BBS

![Les dix étapes entre un compte Cloudflare vide et un BBS ouvert](pictures/set-up.png)

[Votre propre BBS, étape par étape](cloudflare.md) s’adresse à une personne qui n’a jamais utilisé Cloudflare. Chaque étape vous dit ce qu’il faut taper, ce que vous devriez voir et quoi faire si vous voyez autre chose. Si vous connaissez déjà Cloudflare, prenez [la version courte dans le guide de l’exploitant](operator.md#mettre-un-bbs-en-ligne).

Un nouveau BBS est fermé au public. Vous et vos invités êtes les seuls à pouvoir vous y inscrire, ce qui vous laisse le temps d’en faire le tour et de tout préparer avant l’ouverture.

## Voir comment va votre BBS

![La page Requêtes de la fenêtre Télémétrie, avec des notes qui expliquent comment la lire](pictures/telemetry-window.png)

Si vous vous occupez d’un BBS, la fenêtre Télémétrie vous montre s’il fonctionne bien. Elle fait partie du projet et utilise votre propre compte Cloudflare. Vous n’avez donc à vous inscrire à aucun autre service. Ouvrez-la avec **Services → Console de l’exploitant → Télémétrie**.

| Page | Ce qu’elle montre | Quand la regarder |
|---|---|---|
| **Requêtes** | Le nombre de requêtes, les erreurs et les temps de réponse de la dernière heure, du dernier jour ou des 90 derniers jours | Quelqu’un vous dit que le BBS est lent |
| **Objets** | Le nombre de fois où chaque partie du BBS, comme le courrier, les babillards ou le clavardage, lit et écrit des données | Vous voulez savoir ce qui fait monter votre facture de Cloudflare |
| **Fichiers** | L’espace occupé par les photos, les sons, les documents et les sauvegardes de la nuit | Vous prévoyez vos coûts de stockage |

Une ligne en tirets sur le graphique marque chaque nouvelle version du BBS. Vous pouvez ainsi comparer les erreurs et les temps de réponse avant et après une mise à jour.

Le BBS répond toujours d’abord au visiteur. La télémétrie compte la requête ensuite, sans le faire attendre.

![Ce qui se passe quand quelqu’un ouvre une discussion : la page arrive d’abord, puis la télémétrie compte la requête](pictures/sequence-visit.png)

Pour chaque requête, la télémétrie note quelle sorte de page ou d’action a été demandée, si la demande a réussi et combien de temps elle a pris. Elle ne lit pas les noms, les adresses courriel, les messages, les noms de fichiers, les adresses réseau ni les pays.

[Le guide de la télémétrie](telemetry.md) propose une vérification de cinq minutes à faire chaque semaine. Pour essayer la fenêtre maintenant, démarrez le BBS d’essai et connectez-vous avec l’adresse `operator@example.test`.

## Comment il est construit

![Le parcours d’une requête, du navigateur au BBS, à ses données et à ses fichiers](pictures/data-plane.png)

Le BBS se compose de plusieurs Workers de Cloudflare, des programmes qui fonctionnent dans les centres de données de cette entreprise.

- `ll-bbs` répond au navigateur. Il vérifie qui fait la demande et ce que cette personne a le droit de faire.
- `ll-bbs-seal` chiffre les adresses courriel et envoie les courriels du BBS.
- `ll-bbs-telemetry` compte les requêtes, si vous l’activez.

Chaque membre, chaque babillard et chaque salon a son propre Durable Object, une petite base de données qui traite un changement à la fois. Deux personnes ne peuvent donc pas écraser les changements l’une de l’autre. Les photos, les documents et les sauvegardes de la nuit sont conservés dans R2, le stockage de fichiers de Cloudflare.

[Comment fonctionne le BBS](how-it-works.md) explique tout cela en images. [L’architecture](../architecture.md) donne les détails techniques et [l’étude de capacité](../capacity.md) estime ce que coûterait un BBS de 100 000 membres. Ces deux dernières pages sont en anglais.

## S’y retrouver dans le code

| Chemin | Ce qu’il contient |
|---|---|
| [`workers/bbs/src`](../../workers/bbs/src) | Le code du serveur, avec un dossier par fonction, comme `mail`, `conf`, `chat` et `files` |
| [`workers/bbs/app`](../../workers/bbs/app) | Le code qui fonctionne dans le navigateur : les fenêtres, les menus et les trois thèmes visuels |
| [`workers/bbs/doors.txt`](../../workers/bbs/doors.txt) | La liste des routes, que le code appelle « doors », avec la permission que chacune exige |
| [`workers/bbs/stores.txt`](../../workers/bbs/stores.txt) | La liste de tout ce que le BBS conserve, avec qui peut le lire et comment il est supprimé |
| [`workers/seal`](../../workers/seal) | Le Worker qui chiffre les adresses courriel et envoie les courriels du BBS |
| [`workers/telemetry`](../../workers/telemetry) | Le Worker qui compte les requêtes et prépare les graphiques |
| [`workers/stand-in`](../../workers/stand-in) | Des remplaçants pour le service de courriel, les clés enregistrées et un site Web relié, pour qu’un BBS d’essai n’envoie jamais un vrai courriel |
| [`hub-core`](../../hub-core) | Une bibliothèque de code commun pour les routes, les limites, les sauvegardes et les mises en ligne, copiée ici avec son numéro de version et une somme de contrôle pour chaque fichier |
| [`test`](../../test) | Les tests du code du serveur et du navigateur |
| [`tools`](../../tools) | Le BBS d’essai, les tests d’acceptation, la recherche de clés exposées et les scripts qui dessinent les images |

## Sécurité

[La politique de sécurité](../../SECURITY.md) (en anglais) explique comment signaler une vulnérabilité en privé, comment les membres sont protégés et où cette protection s’arrête. Les messages privés ne sont pas chiffrés de bout en bout.

## Contribuer

[Le guide de contribution](../../CONTRIBUTING.md) explique comment le code est organisé et ce qu’il faut lancer avant d’envoyer un changement. La version 1 compte [130 fonctions](../features.md), présentées chacune avec son test. Si vous cherchez quelque chose à construire, choisissez une idée dans [la feuille de route](../../ROADMAP.md). [La page Histoire](../history.md) explique d’où vient la liste des fonctions. Toutes ces pages sont en anglais.

Après avoir modifié le code, lancez `npm test`. Il faut compter environ cinq minutes. Certains tests font échouer le BBS exprès, et des messages comme « uncaught exception » sont donc normaux. Ce qui compte, c’est le résumé de chaque groupe de tests, qui ne devrait montrer aucun échec.

## Licence

Le code est sous [licence MIT](../../LICENSE). Les images et la police Harbour System sont sous licence [CC BY 4.0](../../LICENSE-ART). Le Guide d’utilisation utilise aussi la police EB Garamond, sous [SIL Open Font License](../../workers/bbs/app/guide/type/OFL.txt). [Les crédits des images](../../ART.md) indiquent par qui ou avec quoi chaque image a été faite, et [NOTICE](../../NOTICE) nomme les propriétaires des marques mentionnées dans le projet.

# Life and Logic BBS

> Traduction du [texte anglais](../../README.md). En cas de différence, l’anglais fait foi.

![La couverture du guide du propriétaire, avec un ordinateur compact des années 1990 qui montre le BBS](pictures/cover.png)

## Ce que c’est

Life and Logic BBS est un babillard électronique comme ceux des années 1990 et il s’ouvre dans un navigateur Web. Chaque membre y trouve un Bureau avec une Boîte aux lettres, des discussions, des salons de clavardage, un calendrier, un répertoire des membres et une bibliothèque de fichiers. Les fenêtres se déplacent, les icônes attendent un double-clic et les Nouvelles arrivent à l’Accueil.

![Le Bureau d’un membre, avec l’Accueil ouvert et un drapeau sur chaque endroit qui a du nouveau](pictures/screen-desktop.png)

Vous pouvez le visiter sans compte et lire les discussions ouvertes à tous. Pour participer, vous donnez une adresse courriel et le BBS vous envoie un lien. Il n’y a aucun mot de passe à retenir.

- **Discuter.** Chaque babillard a ses propres droits : qui lit, qui écrit, qui approuve et qui s’occupe de l’endroit.
- **Écrire.** Historique montre qui a lu une lettre. Annuler l’envoi redemande les copies aux lecteurs qui ne les ont pas classées dans un dossier.
- **Avoir sa place.** Un membre peut ouvrir son propre BBS, choisir son apparence et décider qui entre.
- **Lire partout.** Le BBS fonctionne sur un téléphone ou avec le clavier seul et montre les pages enregistrées quand le réseau est coupé.
- **Choisir sa langue.** Les fenêtres et les courriels parlent anglais, français et coréen. Le français et le coréen sont des traductions et l’anglais fait foi.
- **Veiller sur le BBS.** La [télémétrie](#la-télémétrie-vous-dit-comment-va-votre-bbs) montre aux exploitants si le BBS est fréquenté, rapide ou plein, sans nommer personne.
- **Partir.** Un membre peut télécharger une copie de son compte ou le supprimer. [Certaines données restent](../data.md#what-stays) (en anglais).

Vous pouvez aussi en faire fonctionner un vous-même. Le BBS se trouve chez Cloudflare, une entreprise qui loue de l’espace sur des ordinateurs partout dans le monde. Vous n’avez donc aucune machine à acheter ni à garder allumée.

## Choisir votre guide

| Vous êtes | Commencez ici |
|---|---|
| Une personne curieuse qui veut le voir | [Faire fonctionner le BBS sur votre ordinateur](#faire-fonctionner-le-bbs-sur-votre-ordinateur). C’est gratuit et sans compte. |
| Une personne qui découvre Cloudflare et qui veut son propre BBS | [Votre propre BBS étape par étape](cloudflare.md). Ce guide explique chaque mot quand il arrive. |
| Une personne qui se demande comment tout cela tient ensemble | [Comment fonctionne le BBS](how-it-works.md), en images. |
| Une personne qui s’occupe d’un BBS | [Le guide de l’exploitant](operator.md) pour le travail de tous les jours et [Télémétrie](telemetry.md) pour les chiffres. |
| Un développeur | [Architecture](../architecture.md), puis [les guides des secteurs](../areas/README.md) (en anglais). |
| Une personne qui traduit les guides | [Traduire les guides](../translating.md) (en anglais), avec les consignes à donner à un modèle d’OpenAI. |
| Une personne qui revient après un temps | [L’aide-mémoire](cheat-sheet.md), avec les commandes sur une page. |
| Une personne arrêtée par un mot | [Le glossaire](glossary.md). |

[Toute la documentation](contents.md) tient dans une seule table des matières.

## La télémétrie vous dit comment va votre BBS

![La page Requêtes de la fenêtre Télémétrie, avec cinq notes numérotées](pictures/telemetry-window.png)

Un BBS à vous soulève trois questions. Les gens arrivent-ils à s’en servir ? Est-il rapide ? Qu’est-ce qui se remplit ? Les exploitants ont une fenêtre qui y répond. Il n’y a rien à installer et aucune autre entreprise que Cloudflare n’y participe.

| Page | Ce que vous apprenez | Quand elle vous aide |
|---|---|---|
| **Requêtes** | Combien de visites, combien d’échecs et combien de temps ont pris les réponses, pour l’heure, le jour ou 90 jours | Quelqu’un dit que le BBS est lent |
| **Objets** | Combien de travail fait chaque partie du BBS | Vous vous demandez de quoi se compose votre facture de Cloudflare |
| **Fichiers** | Le poids des photos, des sons, des documents et des copies de nuit | Vous planifiez les trois prochains mois |

Une marque sur le graphique montre chaque nouvelle version. Vous voyez ainsi si une mise en ligne a changé quelque chose.

**Le visiteur n’y perd aucun temps.** Le comptage commence quand la réponse est déjà partie.

![Un échange en neuf étapes : le visiteur reçoit la page et le programme de comptage compte la visite seulement ensuite](pictures/sequence-visit.png)

**Elle compte des visites et jamais des personnes.** Le programme de comptage garde l’étiquette de la porte d’entrée, le résultat et le temps. Il ne lit jamais les noms, les adresses courriel, les messages, les noms de fichiers, les adresses réseau ou les pays.

[Le guide de la télémétrie](telemetry.md) explique chaque chiffre, propose une vérification de cinq minutes pour chaque semaine et indique quoi faire quand un chiffre semble faux. Pour voir la fenêtre dès maintenant, connectez-vous au BBS d’essai ci-dessous avec l’adresse `operator@example.test`.

## Faire fonctionner le BBS sur votre ordinateur

Vous avez besoin de deux programmes gratuits : [Node.js](https://nodejs.org) version 24, qui fait fonctionner le BBS, et [git](https://git-scm.com), qui va le chercher. Ouvrez un terminal, la fenêtre où vous tapez des commandes (Terminal sur un Mac, PowerShell sous Windows), et entrez ces lignes une à la fois.

```
git clone https://github.com/Anashel-RPG/lifeandlogic-bbs.git board
cd board
npm ci
node tools/practice.mjs
```

La première ligne copie le BBS dans un dossier nommé `board`. La deuxième entre dans ce dossier. La troisième va chercher les pièces dont le BBS a besoin. La dernière ouvre un BBS d’essai avec des membres inventés et rien ne quitte votre ordinateur.

### Lire une discussion

1. Laissez le terminal ouvert. Suivez la ligne `Open` jusqu’au BBS temporaire sur `localhost`, ce qui veut dire votre propre ordinateur. Le navigateur vous avertit au sujet du certificat, parce que le BBS vient de le créer pour cette visite. Acceptez cet avertissement seulement pour cette adresse locale.
2. Choisissez **Se connecter…**, écrivez `alex@example.test` et appuyez sur **Envoyer le lien**.
3. Regardez le terminal. Le courriel y arrive, avec un lien. Ouvrez le lien le plus récent pour cette adresse dans le même navigateur. Si aucun lien ne paraît, vérifiez l’attente indiquée sur la carte de connexion avant de redemander. Une confirmation accuse réception de la demande. Elle ne garantit pas un nouveau courriel.
4. Double-cliquez sur **Babillards** et ouvrez **Harbour Watch**. Ouvrez **Beacon test schedule**. Jo Park y demande qui peut écouter depuis le vieux quai. Ouvrez **Re: Beacon test schedule** pour lire la réponse de Mara Chen. Servez-vous du crayon pour écrire un message.
5. Choisissez **Aide → Guide d’utilisation** pour les autres fenêtres. Choisissez **Fichier → Se déconnecter** pour changer de membre.

![La fenêtre Harbour Watch : les messages à gauche et le message de Jo Park à droite](pictures/screen-conference.png)

| Adresse d’exemple | Membre |
|---|---|
| `operator@example.test` | Night Desk peut ouvrir **Services → Console de l’exploitant**. |
| `alex@example.test` | Alex Grant |
| `mara@example.test` | Mara Chen |
| `jon@example.test` | Jon Bell |
| `jo@example.test` | Jo Park |
| `lea@example.test` | Lea Klein |

Ctrl+C arrête le BBS et supprime les fichiers temporaires. Utilisez `node tools/practice.mjs --empty` pour commencer sans les membres et les discussions d’exemple. Tout le monde peut s’y inscrire et `operator@example.test` en est l’exploitant. Utilisez `node tools/practice.mjs --port 8443` pour choisir un port.

Si vous prévoyez de changer le code, lancez aussi `npm test`. Comptez environ cinq minutes. Certains tests interrompent le BBS exprès et vous verrez peut-être « uncaught exception », « NOSENTRY » ou « console warning ». Vérifiez que les résultats des tests et les derniers tests des feuilles de style indiquent `fail 0`.

## Installer le BBS dans votre propre compte

![Le chemin vers votre propre BBS, en dix étapes](pictures/set-up.png)

[Votre propre BBS étape par étape](cloudflare.md) vous mène d’un compte Cloudflare vide à un BBS ouvert. Ce guide dit à quoi sert chaque étape, ce que vous devriez voir et quoi faire quand vous voyez autre chose. Si vous connaissez déjà Cloudflare, [le guide de l’exploitant](operator.md#mettre-un-bbs-en-ligne) donne les mêmes étapes en version courte. Un nouveau BBS est fermé au départ. Vous pouvez donc en faire le tour avant que quelqu’un d’autre y entre.

## Comment circulent les données

![Le parcours des données : le navigateur, la réception, les classeurs et la réserve](pictures/data-plane.png)

Chaque requête arrive à un seul programme, `ll-bbs`, qui travaille comme la réception d’un bureau. Derrière lui, chaque membre, chaque babillard et chaque salon a son propre petit classeur, avec un seul commis qui est le seul à y écrire. Les photos et les copies de nuit vont dans une réserve. Un deuxième programme envoie les courriels de connexion et un troisième compte les visites une fois qu’elles sont terminées.

[Comment fonctionne le BBS](how-it-works.md) suit un message à travers cette image. [Architecture](../architecture.md) donne la version exacte et [Capacité](../capacity.md) estime ce que 100 000 membres en demanderaient. Ces deux pages sont en anglais.

## La carte du code

| Dossier | Ce qu’il contient |
|---|---|
| [`workers/bbs/src`](../../workers/bbs/src) | le BBS : un dossier pour chaque secteur, comme `mail`, `conf`, `chat` et `files` |
| [`workers/bbs/app`](../../workers/bbs/app) | la page : les fenêtres, les menus, les trois apparences |
| [`workers/bbs/doors.txt`](../../workers/bbs/doors.txt) | chaque porte d’entrée enregistrée, avec son droit et son compte |
| [`workers/bbs/stores.txt`](../../workers/bbs/stores.txt) | le registre de ce que le BBS conserve et efface |
| [`workers/seal`](../../workers/seal) | un deuxième Worker, qui scelle les adresses courriel et envoie les courriels |
| [`workers/telemetry`](../../workers/telemetry) | les comptes et les graphiques pour les exploitants |
| [`workers/stand-in`](../../workers/stand-in) | le service de courriel, le coffre-fort et le portail de l’essai |
| [`hub-core`](../../hub-core) | la partie d’une bibliothèque partagée que ce BBS utilise, copiée telle quelle, avec sa version et l’empreinte de chaque fichier : portes d’entrée, limites, copies de nuit, mises en ligne |
| [`test`](../../test) | les tests du serveur et de la page |
| [`tools`](../../tools) | le lieu d’essai, les essais d’acceptation, la recherche de clés, les dessins |

## Sécurité

[SECURITY.md](../../SECURITY.md) dit comment signaler un défaut en privé, ce qui protège les membres et ce que le BBS ne fait pas. Les messages privés ne sont pas chiffrés de bout en bout.

## Contribuer

[CONTRIBUTING.md](../../CONTRIBUTING.md) dit comment le code est écrit et ce qu’il faut lancer avant d’envoyer un changement. Les [130 fonctions](../features.md) de la version 1 sont dans une liste avec leurs tests et celles de [ROADMAP.md](../../ROADMAP.md) sont ouvertes à tous. La page [Histoire](../history.md) raconte d’où vient la liste.

## Licence

Le code est sous [licence MIT](../../LICENSE). Les dessins et Harbour System sont sous [CC BY 4.0](../../LICENSE-ART). Le Guide d’utilisation utilise aussi EB Garamond, sous [SIL Open Font License](../../workers/bbs/app/guide/type/OFL.txt). Les [crédits des dessins](../../ART.md) donnent les sources. [NOTICE](../../NOTICE) nomme les propriétaires des produits de l’époque.

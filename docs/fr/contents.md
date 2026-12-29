# Documentation

> Traduction du [texte anglais](../README.md). Si les deux textes diffèrent, suivez le texte anglais.

![Un ordinateur des années 1990 qui affiche le Bureau de Life and Logic BBS, sur la couverture du guide du propriétaire](pictures/cover.png)

## Par où commencer

| Ce que vous voulez faire | Où aller |
|---|---|
| Essayer le BBS pour la première fois | [Le faire fonctionner sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur) |
| Héberger un BBS, même si vous ne connaissez pas Cloudflare | [Votre propre BBS, étape par étape](cloudflare.md) |
| Comprendre ce qui se passe quand vous cliquez sur Envoyer | [Comment fonctionne le BBS](how-it-works.md) |
| Lire les graphiques et savoir quoi en faire | [Télémétrie](telemetry.md) |
| Vous occuper d’un BBS au quotidien | [Le guide de l’exploitant](operator.md) |
| Retrouver une commande | [L’aide-mémoire](cheat-sheet.md) |
| Chercher le sens d’un mot | [Le glossaire](glossary.md) |
| Traduire les guides | [Le guide de traduction](../translating.md) |
| Modifier le code | [L’architecture](../architecture.md), puis [les guides par secteur](../areas/README.md) |

Le reste de cette page donne la liste de tous les documents. Huit d’entre eux sont en français : le guide du projet, l’installation étape par étape, « Comment fonctionne le BBS », le guide de l’exploitant, la télémétrie, l’aide-mémoire, le glossaire et cet index. Les autres sont en anglais.

## Utiliser un BBS et s’en occuper

| Document | Ce qu’il contient |
|---|---|
| [Guide du projet](README.md) | Ce qu’est le BBS et comment l’essayer avec des membres d’exemple |
| [Votre propre BBS, étape par étape](cloudflare.md) | Le coût, puis dix étapes entre un compte Cloudflare vide et un BBS ouvert |
| [Comment fonctionne le BBS](how-it-works.md) | Les personnes, les rôles, le stockage et le parcours d’un message, en images |
| [Guide de l’exploitant](operator.md) | Les réglages, les tâches quotidiennes, les signalements, les mises à jour, les sauvegardes et les pannes |
| [Télémétrie](telemetry.md) | Comment lire les pages Requêtes, Objets et Fichiers |
| [Aide-mémoire](cheat-sheet.md) | Les commandes, les adresses et les noms chez Cloudflare, sur une seule page |
| [Glossaire](glossary.md) | Les mots utilisés dans le projet et ce qu’ils veulent dire |
| [Fonctions de la version 1](../features.md) | Les 130 fonctions, la fenêtre où se trouve chacune et son test |
| [Feuille de route](../../ROADMAP.md) | Les idées que personne n’a encore réalisées, par secteur et par numéro |
| [Données](../data.md) | Ce que le BBS conserve, pendant combien de temps, et ce qui reste après la suppression d’un compte |
| [Sécurité](../../SECURITY.md) | Comment signaler une vulnérabilité en privé et comment les membres sont protégés |
| [Capacité](../capacity.md) | L’utilisation et le coût estimés pour un BBS de 100 000 membres |
| [Guide de traduction](../translating.md) | Comment traduire ces guides avec un modèle d’OpenAI et faire vérifier le résultat |
| [Histoire](../history.md) | Les babillards électroniques, des lignes téléphoniques au Bureau avec ses fenêtres |

## Modifier le BBS

| Document | Ce qu’il contient |
|---|---|
| [Contribuer](../../CONTRIBUTING.md) | Comment le code est organisé et ce qu’il faut lancer avant d’envoyer un changement |
| [Architecture](../architecture.md) | Comment les requêtes sont traitées et quelle partie du code peut écrire chaque donnée |
| [Guides par secteur](../areas/README.md) | Les fichiers, les données et les tests de chaque partie du BBS |
| [Composants de l’interface](../../workers/bbs/app/kit/README.md) | Les fenêtres, les boutons et les listes à utiliser pour construire un écran |
| [Thèmes visuels](../../workers/bbs/app/looks/README.md) | Les feuilles de style des trois thèmes, que le code appelle « looks » |
| [Crédits des images](../../ART.md) | Par qui ou avec quoi chaque image et chaque police ont été faites, et sous quelle licence |
| [Comment refaire les images](../../tools/art/README.md) | Les commandes et les fichiers d’origine dont elles ont besoin |
| [D’où viennent les images](../../tools/art/PROVENANCE.md) | L’histoire de chaque série d’icônes, de la première esquisse aux corrections |
| [Formulaire pour signaler un bogue](../../.github/ISSUE_TEMPLATE/fault.md) | Ce qu’il faut indiquer quand quelque chose ne fonctionne pas |
| [Formulaire pour demander une fonction](../../.github/ISSUE_TEMPLATE/feature.md) | Comment décrire ce que vous aimeriez que le BBS fasse |
| [Formulaire de demande de fusion (pull request)](../../.github/pull_request_template.md) | Ce qu’il faut écrire quand vous envoyez un changement |

## Guides par secteur

Chaque guide suit une action à travers le code. Choisissez la partie du BBS que vous voulez modifier.

| Partie du BBS | Guides |
|---|---|
| Comptes | [La connexion](../areas/sign.md), puis [la copie et la suppression d’un compte](../areas/leave.md) |
| Pages et Bureau | [Les adresses publiques](../areas/public.md), [le Bureau](../areas/desk.md) et [les textes de l’interface](../areas/words.md) |
| Données communes | [Le format des requêtes](../areas/shapes.md) et [la liste des babillards](../areas/board.md) |
| Discussions | [Les babillards](../areas/conf.md), [le courrier](../areas/mail.md) et [le clavardage](../areas/chat.md) |
| Outils des membres | [Les profils](../areas/people.md), [le calendrier](../areas/dates.md) et [la recherche](../areas/search.md) |
| Fichiers et connexions | [Les fichiers](../areas/files.md) et [l’agent relié au BBS](../areas/agent.md) |
| Console de l’exploitant | [Les signalements, les membres et la télémétrie](../areas/ops.md) |

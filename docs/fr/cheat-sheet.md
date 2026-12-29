# Aide-mémoire

> Traduction du [texte anglais](../cheat-sheet.md). Si les deux textes diffèrent, suivez le texte anglais.

Vous trouverez ici, sur une seule page, les commandes, les adresses et les noms chez Cloudflare dont vous avez besoin. Tapez les commandes dans le dossier `board`. Celles qui mettent une version en ligne ont aussi besoin de [votre fichier de réglages](cloudflare.md#4-remplir-votre-fichier-de-réglages), indiqué dans le même terminal.

## Sur votre ordinateur

| Ce que vous voulez faire | Ce qu’il faut taper |
|---|---|
| Démarrer un BBS d’essai avec des membres d’exemple | `node tools/practice.mjs` |
| Démarrer un BBS d’essai vide | `node tools/practice.mjs --empty` |
| Choisir le port du BBS d’essai | `node tools/practice.mjs --port 8443` |
| Arrêter le BBS d’essai | Ctrl+C |
| Lancer les tests | `npm test` |
| Lancer toutes les vérifications d’une mise en ligne | `npm run check` |
| Chercher des clés et des chemins privés avant de partager le code | `npm run scan` |

## Votre BBS en ligne

| Ce que vous voulez faire | Ce qu’il faut taper |
|---|---|
| Dire au terminal où est votre fichier de réglages, sur un Mac ou sous Linux | `export BBS_PLACE="<your folder>/place.json"` |
| Dire au terminal où est votre fichier de réglages, dans PowerShell | `$env:BBS_PLACE = "<your folder>\place.json"` |
| Voir à quel compte Cloudflare vous êtes connecté | `npx wrangler whoami` |
| Essayer une mise en ligne sans rien envoyer | `node publish.mjs next --dry-run` |
| Mettre à jour le BBS d’essai | `node publish.mjs next --go` |
| Mettre à jour le BBS en service | `node publish.mjs live --go` |
| Voir la liste des mises en ligne passées | `node publish.mjs live --log` |
| Voir à quelle version vous reviendriez | `node publish.mjs live --back` |
| Revenir à la version précédente | `node publish.mjs live --back --go --why "<the reason>"` |
| Voir la liste des noms des secrets | `npx wrangler secret list --name ll-bbs` |

La toute première mise en ligne du BBS d’essai et celle du BBS en service ont aussi besoin de `--first "a new board"`. [Le guide d’installation](cloudflare.md) explique chaque commande, et `node publish.mjs`, tapé seul, les affiche toutes.

## Les adresses d’un BBS

| Adresse | Ce qu’elle ouvre |
|---|---|
| `/` | Le Bureau |
| `/board`, `/news`, `/community`, `/user-guide` | La fenêtre qui porte ce nom. [Partager un lien](operator.md#partager-un-lien) donne la liste des autres |
| `/help`, `/history`, `/terms`, `/privacy` | Une page de texte |
| `/health` | La version du BBS qui fonctionne en ce moment |

## Les noms dans votre compte Cloudflare

| BBS en service | BBS d’essai | Ce que c’est |
|---|---|---|
| `ll-bbs` | `ll-bbs-next` | Le BBS |
| `ll-bbs-seal` | `ll-bbs-seal-next` | Le programme qui chiffre les adresses courriel et envoie les courriels |
| `ll-bbs-telemetry` | `ll-bbs-telemetry-next` | Le programme qui compte les requêtes |
| Aucun | `ll-bbs-stand-in-next` | Le remplaçant du service de courriel |
| `ll-bbs-files` | `ll-bbs-files-next` | Les fichiers des membres |
| `ll-bbs-copies` | `ll-bbs-copies-next` | Les sauvegardes de la nuit |

[Index de la documentation](contents.md)

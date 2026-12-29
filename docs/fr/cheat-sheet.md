# Aide-mémoire

> Traduction du [texte anglais](../cheat-sheet.md). En cas de différence, l’anglais fait foi.

Voici les commandes, les adresses et les noms du BBS sur une seule page. Tapez les commandes dans le dossier `board`. Les commandes qui mettent en ligne ont besoin de votre [fichier de lieu](cloudflare.md#4-remplir-votre-fichier-de-lieu) dans le même terminal.

## Sur votre ordinateur

| Vous voulez | Tapez |
|---|---|
| Ouvrir un BBS d’essai avec des membres inventés | `node tools/practice.mjs` |
| En ouvrir un vide | `node tools/practice.mjs --empty` |
| Choisir son port | `node tools/practice.mjs --port 8443` |
| L’arrêter | Ctrl+C |
| Lancer les tests | `npm test` |
| Lancer tout ce que vérifie une mise en ligne | `npm run check` |
| Chercher des clés et des chemins privés avant de partager le code | `npm run scan` |

## Votre BBS en ligne

| Vous voulez | Tapez |
|---|---|
| Dire où se trouve votre fichier de lieu, sur un Mac ou sous Linux | `export BBS_PLACE="<your folder>/place.json"` |
| Faire de même dans PowerShell | `$env:BBS_PLACE = "<your folder>\place.json"` |
| Voir quel compte Cloudflare vous utilisez | `npx wrangler whoami` |
| Faire une simulation sans rien envoyer | `node publish.mjs next --dry-run` |
| Mettre en ligne sur le lieu d’essai | `node publish.mjs next --go` |
| Mettre en ligne sur le BBS en service | `node publish.mjs live --go` |
| Lire la liste des mises en ligne | `node publish.mjs live --log` |
| Voir où mènerait un retour | `node publish.mjs live --back` |
| Revenir à la version d’avant | `node publish.mjs live --back --go --why "<the reason>"` |
| Voir la liste des noms des secrets | `npx wrangler secret list --name ll-bbs` |

La première mise en ligne de chaque lieu a aussi besoin de `--first "a new board"`. Le guide [Votre propre BBS](cloudflare.md) explique chaque commande et `node publish.mjs` tout seul les affiche toutes.

## Les adresses d’un BBS

| Adresse | Ce qui répond |
|---|---|
| `/` | Le Bureau |
| `/board`, `/news`, `/community`, `/user-guide` | La fenêtre de ce nom. Les autres sont dans [Partager un lien](operator.md#partager-un-lien) |
| `/help`, `/history`, `/terms`, `/privacy` | Une page de texte |
| `/health` | La version en service |

## Les noms dans votre compte Cloudflare

| Nom | Ce que c’est | Pendant l’essai |
|---|---|---|
| `ll-bbs` | Le BBS | `ll-bbs-next` |
| `ll-bbs-seal` | La salle du courrier | `ll-bbs-seal-next` |
| `ll-bbs-telemetry` | La personne qui compte | `ll-bbs-telemetry-next` |
| Aucun | Le remplaçant du service de courriel | `ll-bbs-stand-in-next` |
| `ll-bbs-files` | Les fichiers des membres | `ll-bbs-files-next` |
| `ll-bbs-copies` | Les copies de nuit | `ll-bbs-copies-next` |

[Table des matières de la documentation](contents.md)

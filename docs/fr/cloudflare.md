# Votre propre BBS, étape par étape

> Traduction du [texte anglais](../cloudflare.md). Si les deux textes diffèrent, suivez le texte anglais.

Ce guide vous mène d’un compte Cloudflare vide à un BBS qui porte votre nom. Vous n’avez pas besoin de connaître Cloudflare ni d’avoir beaucoup d’expérience avec un terminal. Chaque étape vous dit à quoi elle sert, ce qu’il faut taper et ce que vous devriez voir. Vous pouvez vous arrêter après n’importe quelle étape et continuer un autre jour.

![Dix étapes en trois groupes : se préparer, installer le BBS chez Cloudflare et l’ouvrir](pictures/set-up.png)

**Sur cette page :** [Ce que cela coûte](#ce-que-cela-coûte) · [Ce qu’il vous faut](#ce-quil-vous-faut) · [Huit mots de Cloudflare](#huit-mots-de-cloudflare) · [1. Essayer le BBS chez vous](#1-essayer-le-bbs-chez-vous) · [2. Ouvrir deux comptes](#2-ouvrir-deux-comptes) · [3. Relier un domaine](#3-relier-un-domaine) · [4. Remplir votre fichier de réglages](#4-remplir-votre-fichier-de-réglages) · [5. Enregistrer la clé du courriel](#5-enregistrer-la-clé-du-courriel) · [6. Créer l’espace de stockage](#6-créer-lespace-de-stockage) · [7. Définir les secrets](#7-définir-les-secrets) · [8. Mettre un BBS d’essai en ligne](#8-mettre-un-bbs-dessai-en-ligne) · [9. Mettre le BBS en service](#9-mettre-le-bbs-en-service) · [10. Ouvrir le BBS](#10-ouvrir-le-bbs) · [Si quelque chose ne va pas](#si-quelque-chose-ne-va-pas) · [Surveiller vos dépenses](#surveiller-vos-dépenses)

## Ce que cela coûte

Un BBS pour un groupe d’amis devrait coûter environ 5 $ par mois, plus le domaine. Les prix sont en dollars américains et ont été vérifiés le 28 décembre 2026.

| Service | Prix | Ce qu’utilise un petit BBS |
|---|---|---|
| Forfait Workers Paid | 5 $ par mois pour tout le compte | Le forfait comprend 10 millions de requêtes par mois |
| Durable Objects, où le BBS garde ses messages et ses membres | Compris jusqu’à 1 million de requêtes, 25 milliards de lignes lues, 50 millions de lignes écrites et 5 Go par mois | Généralement moins que ce qui est compris |
| R2, où le BBS garde ses fichiers | Les 10 premiers Go sont gratuits. Ensuite, 0,015 $ par Go chaque mois, ou 0,0185 $ pour un abonnement qui commence en 2027 | Rien, tant que vos membres n’ont pas envoyé beaucoup de fichiers |
| Domaine | Dépend du nom et se paie à l’année | Un domaine |
| Resend, qui achemine les courriels | Voir [leur page de prix](https://resend.com/pricing) | Un courriel pour chaque connexion |

Le forfait gratuit de Workers ne suffit pas, parce que la télémétrie, qui produit les graphiques d’activité du BBS, utilise une fonction réservée au forfait payant. Nous n’avons pas mesuré toutes les sortes de BBS. Vérifiez donc votre propre facture pendant le premier mois. À l’autre bout de l’échelle, [l’étude de capacité](../capacity.md) (en anglais) estime le coût à environ 487 $ par mois pour 100 000 membres.

Cloudflare publie ses prix actuels pour [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) et [R2](https://developers.cloudflare.com/r2/pricing/).

## Ce qu’il vous faut

Réunissez ces choses avant l’étape 2, pour ne pas avoir à vous arrêter en chemin.

- [ ] Un ordinateur où vous pouvez installer des programmes, avec Node.js 24 et Git
- [ ] Une adresse courriel que vous consultez souvent. Vous l’utiliserez pour vous connecter comme exploitant, la personne qui s’occupe du BBS
- [ ] Une carte de paiement, pour le forfait Workers et pour R2
- [ ] Un nom pour votre BBS et le domaine où les gens le trouveront
- [ ] Si vous avez déjà ce domaine, votre mot de passe sur le site où vous l’avez acheté
- [ ] Un gestionnaire de mots de passe, pour enregistrer les secrets de l’étape 7

[L’aide-mémoire](cheat-sheet.md) réunit toutes les commandes sur une page, pour la prochaine fois que vous en aurez besoin.

## Huit mots de Cloudflare

Vous rencontrerez ces huit noms dans les étapes ci-dessous et dans le tableau de bord de Cloudflare. L’image explique chacun d’eux.

![Huit mots de Cloudflare, chacun avec une courte explication](pictures/cloudflare-words.png)

[Le glossaire](glossary.md) explique les autres.

## 1. Essayer le BBS chez vous

*Gratuit et sans compte.*

Suivez [Faire fonctionner le BBS sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur). Vous installerez Node.js et Git, vous copierez le projet et vous vous connecterez comme un membre d’exemple. Vous verrez ainsi ce que vous allez mettre en ligne et vous saurez que votre ordinateur est prêt.

**Vous devriez voir** le Bureau d’Alex Grant. Quand vous en avez fait le tour, appuyez sur Ctrl+C dans le terminal pour arrêter le BBS.

**Si vous n’avez jamais utilisé le terminal :** tapez une ligne, appuyez sur Entrée et attendez que l’invite revienne avant de taper la suivante. L’invite est le petit texte que le terminal affiche quand il est prêt. Toutes les commandes ci-dessous se tapent dans le dossier `board`, celui où vous venez de copier le projet. Si vous avez fermé le terminal, ouvrez-le de nouveau, tapez `cd` et une espace, ajoutez le chemin de ce dossier et appuyez sur Entrée. Sur un Mac, vous pouvez glisser le dossier du Finder jusque dans la fenêtre du terminal pour y écrire son chemin. Sous Windows, cliquez sur le dossier avec le bouton droit, choisissez **Copier en tant que chemin d’accès** et collez-le.

## 2. Ouvrir deux comptes

**Cloudflare** fait fonctionner le BBS. Créez un compte sur [dash.cloudflare.com](https://dash.cloudflare.com), puis faites deux choses dans le tableau de bord :

1. Ouvrez **Workers & Pages**, cherchez le lien vers les forfaits et choisissez **Workers Paid**.
2. Ouvrez **R2 Object Storage** et activez-le. Cloudflare demande une carte de paiement même si les 10 premiers Go sont gratuits.

**Resend** achemine les courriels de connexion. Créez un compte sur [resend.com](https://resend.com) et gardez la page ouverte, parce que vous y reviendrez deux fois.

Activez la connexion en deux étapes pour les deux comptes. Une personne qui entre dans votre compte Cloudflare a le contrôle de votre BBS, et une personne qui entre dans Resend peut envoyer des courriels au nom du BBS.

## 3. Relier un domaine

Un domaine est l’adresse que les gens tapent, comme `example.com`. Votre BBS aura un nom placé devant, comme `bbs.example.com`.

**Si vous n’avez pas de domaine,** achetez-en un dans le tableau de bord de Cloudflare, dans la section sur l’enregistrement des domaines. Il est relié dès le départ et vous pouvez passer directement à la partie sur Resend.

**Si vous en avez acheté un ailleurs,** reliez-le à Cloudflare :

1. Dans le tableau de bord, choisissez **Onboard a domain** et tapez votre domaine sans `www`.
2. Choisissez le forfait **Free**. Il suffit pour un BBS et il est distinct du forfait Workers de l’étape 2.
3. Cloudflare affiche les enregistrements DNS qu’il a trouvés. Ces lignes disent où se trouvent votre site Web et votre courriel. Si ce domaine vous sert déjà, comparez-les avec celles de votre entreprise actuelle et ajoutez celles qui manquent. Après la prochaine étape, seule la liste de Cloudflare compte. S’il y manque une ligne, votre site ou votre courriel peut cesser de fonctionner.
4. Cloudflare vous donne deux serveurs de noms (*nameservers*), qui ressemblent à `ada.ns.cloudflare.com`. Allez sur le site de l’entreprise où vous avez acheté le domaine. Si un réglage appelé DNSSEC est activé, désactivez-le. Remplacez ensuite les serveurs de noms par les deux de Cloudflare.
5. Attendez que le domaine affiche **Active**. Il faut souvent quelques minutes, et parfois une journée.

**Ajoutez ensuite le domaine à Resend.** Dans Resend, ouvrez **Domains** et ajoutez votre domaine. Resend a besoin de quelques enregistrements DNS chez Cloudflare, qui prouvent que le domaine est à vous et qui aident vos courriels à se rendre dans la boîte de réception. Choisissez **Sign in to Cloudflare** et Resend les ajoute pour vous. Si vous préférez les ajouter vous-même, [le guide de Resend pour Cloudflare](https://resend.com/docs/guides/dns/cloudflare) montre ce qu’il faut écrire dans chaque champ.

**Vous devriez voir** « Active » dans Cloudflare et « Verified » dans Resend. Attendez d’avoir les deux, parce que Resend n’envoie rien à partir d’un domaine qu’il n’a pas vérifié.

## 4. Remplir votre fichier de réglages

Le BBS a besoin de connaître son adresse, son nom et le compte où il fonctionne. Vous écrivez tout cela dans un seul fichier, `place.json`. Il reste sur votre ordinateur, à l’extérieur du dossier `board`, et une mise à jour du BBS n’y touche donc jamais.

1. Créez un dossier à côté de `board`, par exemple `my-board`.
2. Copiez-y le fichier `tools/release/place.example.json`, qui se trouve dans le projet, et nommez la copie `place.json`.
3. Ouvrez-la dans un éditeur de texte brut et modifiez les lignes ci-dessous. Sous Windows, le Bloc-notes convient. Sur un Mac, prenez un éditeur de code gratuit comme Visual Studio Code, parce que TextEdit peut remplacer les guillemets droits par des guillemets courbes.

| Ligne | Ce qu’il faut écrire |
|---|---|
| `account` | L’identifiant de votre compte Cloudflare. Dans le tableau de bord, appuyez sur Ctrl+K (Cmd+K sur un Mac) et cherchez **Copy account ID** |
| `host` | L’adresse de votre BBS, comme `bbs.example.com` |
| `practice` | L’adresse de votre BBS d’essai, comme `bbs-next.example.com`. Elle doit être différente de `host` |
| `mail` | Le nom et l’adresse d’où partent vos courriels, comme `My Board <bbs@example.com>`. Utilisez le domaine que Resend a vérifié |
| `vars` | Trois textes à remplacer. `BOARD` est le nom du BBS et `RUN_BY` est la personne ou le groupe qui s’en occupe. `CONTACT` est l’adresse d’une page Web où les gens peuvent vous écrire, comme la page de contact de votre site. Si vous n’avez pas de site, un formulaire en ligne convient aussi. Laissez `OPENING` à `closed`, pour que seules les personnes de votre choix puissent s’inscrire pour l’instant |
| `portal` | Effacez toute la ligne, virgule comprise, et écrivez `"telemetry": { "live": true },` à sa place. Votre BBS en service aura ainsi ses graphiques d’activité. La ligne du portail sert seulement à ceux qui [relient leur propre site Web](operator.md#la-ligne-du-portail) au BBS |
| `vault` | Laissez cette ligne pour l’instant. Vous la remplirez à l’étape 5 |

Sur chaque ligne, sauf `portal`, changez seulement le texte entre les guillemets et laissez les virgules et les accolades à leur place. Le fichier ne contient jamais de clé ni de mot de passe.

Dites maintenant au terminal où se trouve le fichier. Si vous avez donné un autre nom à votre dossier, remplacez `my-board`.

Sur un Mac ou sous Linux :

```sh
export BBS_PLACE="../my-board/place.json"
```

Sous Windows, dans PowerShell :

```powershell
$env:BBS_PLACE = "..\my-board\place.json"
```

Pour vérifier, tapez `cat "$BBS_PLACE"` sur un Mac ou sous Linux, ou `cat $env:BBS_PLACE` dans PowerShell. **Vous devriez voir** le texte de votre fichier de réglages.

Le terminal oublie la ligne `BBS_PLACE` quand vous le fermez. Tapez-la de nouveau chaque fois que vous revenez.

## 5. Enregistrer la clé du courriel

Pour envoyer des courriels avec Resend, votre BBS a besoin d’une clé d’API, un long mot de passe qu’un programme utilise pour parler à un autre. Vous la mettrez dans le **Secrets Store**, la partie de Cloudflare faite pour les clés. Une fois la clé enregistrée, ni le tableau de bord ni les commandes ne l’affichent, même pour vous.

Reliez d’abord Wrangler, l’outil de Cloudflare pour la ligne de commande, à votre compte. Une page s’ouvre dans votre navigateur et demande votre permission.

```
npx wrangler login
```

Vérifiez que cela a fonctionné :

```
npx wrangler whoami
```

**Vous devriez voir** le nom de votre compte et l’identifiant que vous avez écrit à la ligne `account` de `place.json`. Si votre identifiant n’y est pas, vous vous êtes connecté à un autre compte.

Il vous faut ensuite un Secrets Store. Un compte ne peut en avoir qu’un. Vérifiez donc d’abord si le vôtre en a déjà un :

```
npx wrangler secrets-store store list --remote
```

Si la liste en montre un, utilisez son identifiant. Si la réponse est `List request returned no stores`, créez-en un :

```
npx wrangler secrets-store store create "my-board" --remote
```

**Vous devriez voir** l’identifiant du Secrets Store, une longue suite de lettres et de chiffres. Dans `place.json`, allez à la ligne `vault` et écrivez l’identifiant après `store`, à la place des zéros.

Choisissez maintenant un nom pour la clé, sans espaces, comme `resend__my-board`, et écrivez-le sur la même ligne `vault`, à la place de `resend__example-com`. Plus haut dans le fichier, la ligne `mail` qui contient votre adresse ne change pas. Allez ensuite dans Resend, ouvrez **API Keys** et choisissez **Create API Key**. Sélectionnez la permission **Sending access**, pour que la clé serve seulement à envoyer des courriels, et copiez la clé. Resend ne l’affiche qu’une fois.

Dans la commande suivante, remplacez `<ID of the store>`, avec ses deux chevrons, par l’identifiant que vous venez d’écrire. Gardez les guillemets. Si vous avez choisi un autre nom pour la clé, remplacez aussi `resend__my-board`.

```
npx wrangler secrets-store secret create "<ID of the store>" --name "resend__my-board" --scopes workers --remote
```

Quand la commande demande la valeur, collez la clé et appuyez sur Entrée. Le terminal n’affiche pas ce que vous collez. **Vous devriez voir** `Created secret!`. Ne mettez pas la clé dans la commande elle-même, parce que le terminal garde en mémoire ce que vous tapez.

## 6. Créer l’espace de stockage

Les fichiers sont conservés dans R2, dans des dossiers que Cloudflare appelle des buckets. Il vous en faut quatre : deux pour le BBS en service et deux pour le BBS d’essai, dont les noms se terminent par `-next`.

À partir d’ici, recopiez tels quels tous les noms qui commencent par `ll-bbs`. Le code utilise ces noms et vos membres ne les voient jamais.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

Les buckets `copies` contiennent les sauvegardes de la nuit. Demandez à Cloudflare de supprimer les anciennes : après 30 jours pour le BBS en service et après un jour pour le BBS d’essai.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**Vous devriez voir** les quatre noms sous **R2 Object Storage**. Ouvrez les deux buckets `copies` et vérifiez que chacun a la règle de suppression que vous venez d’ajouter. Les deux buckets `files` ne doivent avoir aucune règle de ce genre, parce qu’elle supprimerait les photos et les documents de vos membres.

## 7. Définir les secrets

Le BBS utilise quelques secrets pour chiffrer les adresses courriel et signer les sessions. La plupart sont de longues suites de caractères aléatoires. Cette commande en écrit une pour vous :

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Lancez-la de nouveau chaque fois qu’un tableau ci-dessous demande une suite aléatoire. Utilisez chaque suite une seule fois et enregistrez-la au fur et à mesure dans votre gestionnaire de mots de passe.

Chaque commande ci-dessous nomme le programme qui reçoit le secret. `ll-bbs` est le BBS, et `ll-bbs-seal` chiffre les adresses courriel et envoie les courriels. Sur le BBS d’essai, `ll-bbs-stand-in-next` remplace Resend.

> [!IMPORTANT]
> `NAMES_SECRET_1` chiffre les adresses courriel de vos membres. Si vous le perdez, ces adresses ne pourront plus jamais être lues. Enregistrez-le avant de faire quoi que ce soit d’autre.

Pour le BBS en service :

| Commande | Ce qu’il faut coller |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | Une suite aléatoire |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | Une autre suite aléatoire |
| `npx wrangler secret put OPERATORS --name ll-bbs` | Votre adresse courriel. S’il y a plusieurs exploitants, séparez les adresses par des virgules |
| `npx wrangler secret put INVITED --name ll-bbs` | Les adresses qui peuvent s’inscrire avant l’ouverture du BBS, séparées par des virgules. Vous pouvez sauter cette commande |

Pour le BBS d’essai, avec d’autres suites aléatoires :

| Commande | Ce qu’il faut coller |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | Une suite aléatoire |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | Une autre suite aléatoire |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | Votre adresse courriel |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | Une autre suite aléatoire |

Pour chacun des cinq programmes, la première commande affiche « There doesn’t seem to be a Worker called… ». Wrangler ne trouve aucun Worker de ce nom et propose de le créer. Répondez oui. Il crée un Worker vide, que l’étape 8 remplira.

Pour vérifier votre travail, demandez la liste de chaque programme. **Vous devriez voir** les noms de ses secrets, sans leurs valeurs :

```
npx wrangler secret list --name ll-bbs
npx wrangler secret list --name ll-bbs-seal
npx wrangler secret list --name ll-bbs-next
npx wrangler secret list --name ll-bbs-seal-next
npx wrangler secret list --name ll-bbs-stand-in-next
```

## 8. Mettre un BBS d’essai en ligne

Chaque nouvelle version passe d’abord par un BBS d’essai. Il a sa propre adresse et ses propres données, et il n’envoie jamais de vrai courriel.

![Une nouvelle version va de votre ordinateur au BBS d’essai, puis au BBS en service. Vous pouvez revenir à la version précédente](pictures/release.png)

Commencez par une simulation, qui n’envoie rien à Cloudflare. Elle construit le BBS et lance les tests. Prévoyez donc plusieurs minutes.

```
node publish.mjs next --dry-run
```

**Vous devriez voir** `Nothing was sent.` vers la fin, ce qui veut dire que tout a réussi et que rien n’a été envoyé. Si quelque chose n’est pas prêt, vous verrez `refused` et une liste de ce qu’il faut corriger.

Mettez ensuite le BBS d’essai en ligne. Dans cette commande, `next` désigne le BBS d’essai et `--first` indique que cette adresse n’a aucune version antérieure. Tapez la ligne telle quelle.

```
node publish.mjs next --go --first "a new board"
```

Si la commande répond `refused`, rien n’a été mis en ligne. Elle donne la liste de tout ce qui n’est pas prêt, et vous pouvez donc tout corriger avant de la relancer.

Ouvrez l’adresse de votre BBS d’essai dans un navigateur. Une nouvelle adresse peut prendre quelques minutes avant de répondre. **Vous devriez voir** votre BBS, avec le nom que vous lui avez donné. Visitez-le sans vous connecter et vérifiez que les fenêtres s’ouvrent.

Vous ne pouvez pas vous connecter au BBS d’essai, parce qu’il n’envoie pas ses courriels de connexion et que ce projet n’a aucune commande pour les lire. Pour essayer le BBS comme membre, utilisez les membres d’exemple de [l’étape 1](#1-essayer-le-bbs-chez-vous).

## 9. Mettre le BBS en service

Quand le BBS d’essai vous convient, envoyez la même version sur le BBS en service, celui que vos membres utiliseront.

```
node publish.mjs live --go --first "a new board"
```

Ouvrez l’adresse de votre BBS, choisissez **Se connecter…** et entrez l’adresse que vous avez donnée dans `OPERATORS`. Vous recevrez un courriel avec un lien. Ouvrez ce lien et choisissez un pseudonyme. Vous êtes le premier membre de votre BBS.

**Vous devriez voir** **Services → Console de l’exploitant** dans les menus, ce qui veut dire que le BBS vous reconnaît comme son exploitant.

Les deux BBS ont maintenant une première version et vous n’aurez plus besoin de `--first`. Envoyez chaque version suivante sur le BBS d’essai, regardez le résultat, puis envoyez-la sur le BBS en service :

```
node publish.mjs next --go
node publish.mjs live --go
```

## 10. Ouvrir le BBS

Pour l’instant, seules votre adresse et celles de `INVITED` permettent de s’inscrire. Avant d’ouvrir le BBS à tout le monde, faites ces quatre choses :

1. Ajoutez `/terms`, puis `/privacy`, à la fin de l’adresse de votre BBS et lisez ces deux pages. Elles décrivent ce que fait ce logiciel, et les lois de votre pays peuvent en demander davantage.
2. Écrivez un premier message dans un ou deux babillards, les discussions du BBS, pour que les visiteurs aient quelque chose à lire.
3. Invitez deux ou trois personnes et demandez-leur de se connecter. Les commandes sont juste en dessous.
4. Lisez [Chaque jour](operator.md#chaque-jour) dans le guide de l’exploitant, pour savoir quoi faire quand vous recevrez un premier signalement.

Pour inviter des gens, tapez la première commande et collez toutes leurs adresses, séparées par des virgules. La nouvelle liste remplace l’ancienne. Mettez-y donc tout le monde chaque fois. La deuxième commande enregistre le changement. Sans elle, l’outil refusera votre prochaine mise en ligne.

```
npx wrangler secret put INVITED --name ll-bbs
node publish.mjs live --note "new invitations" --only bbs --go
```

Quand vous êtes prêt à ouvrir le BBS, changez un seul mot à la ligne `vars` de `place.json`, de `closed` à `open` :

```
"OPENING": "open"
```

Envoyez ensuite ce changement sur les deux BBS, avec les deux commandes à la fin de l’étape 9. Le BBS inscrit sa date d’ouverture et tout le monde peut s’inscrire.

## Si quelque chose ne va pas

| Ce que vous voyez | Ce que cela veut généralement dire | Que faire |
|---|---|---|
| `command not found: npx` ou `node` | Node.js est absent, ou le terminal était ouvert pendant que vous l’installiez | Fermez le terminal et ouvrez-le de nouveau. Si l’erreur revient, installez Node.js 24 |
| `npm.ps1 cannot be loaded`, sous Windows | PowerShell ne permet pas ce genre de script | Tapez `npm.cmd` au lieu de `npm` et `npx.cmd` au lieu de `npx` |
| `BBS_PLACE names no file`, ou un fichier qui `does not exist` | Le terminal ne sait pas où est votre fichier de réglages, ou vous n’êtes pas dans le dossier `board` | Allez dans le dossier `board`, puis tapez de nouveau la ligne `BBS_PLACE` de l’étape 4 |
| `the file of the place is not JSON` | Dans `place.json`, il manque une virgule ou un guillemet, ou un guillemet est courbe | Comparez votre fichier avec l’exemple, ligne par ligne |
| `refused`, avec une liste | Certains réglages ne sont pas prêts | Lisez chaque ligne de la liste. Elle nomme ce qui manque |
| L’adresse du BBS d’essai ne s’ouvre pas | La nouvelle adresse n’est pas encore connue partout sur Internet | Attendez dix minutes, puis essayez avec un téléphone |
| Une page qui dit que le service n’est pas prêt (503) | Il manque un secret | Lancez la commande `secret list` pour `ll-bbs` et `ll-bbs-seal`, puis comparez les noms avec l’étape 7 |
| Aucun courriel de connexion n’arrive | Resend n’a pas vérifié le domaine, la clé est incorrecte ou le courriel est dans les indésirables | Suivez [Quand un courriel de connexion n’arrive pas](operator.md#quand-un-courriel-de-connexion-narrive-pas) |
| Quelqu’un à l’étranger lit que le BBS est fermé dans son pays | Le code refuse les visiteurs de la Russie, du Bélarus, de l’Iran, de la Corée du Nord, de Cuba, de la Syrie et du réseau Tor | Voyez la liste dans [countries.ts](../../workers/bbs/src/public/countries.ts) |
| Les menus ne montrent pas la Console de l’exploitant | L’adresse dans `OPERATORS` n’est pas celle avec laquelle vous vous êtes connecté | Corrigez-la comme l’explique [Ajouter ou retirer un exploitant](operator.md#ajouter-ou-retirer-un-exploitant) |

Si vous êtes encore bloqué, remplissez le [formulaire pour signaler un bogue](../../.github/ISSUE_TEMPLATE/fault.md) (en anglais) sur la page du projet. Dites à quelle étape vous étiez et copiez le message que vous avez vu. Ne collez jamais une clé, un secret ou un lien de connexion.

## Surveiller vos dépenses

Faites ceci le premier jour. Dans le tableau de bord de Cloudflare, ouvrez **Manage Account → Billing → Billable Usage** et choisissez **Budget alerts**. Beaucoup de nouveaux comptes ont déjà une alerte à 10 $. Si le vôtre n’en a pas, choisissez **Set Budget Alert** et entrez un montant. Cloudflare vous envoie un courriel quand vous l’atteignez et le BBS continue de fonctionner. Le calcul se fait une fois par jour, et le courriel peut donc arriver avec un jour de retard.

Vous pouvez aussi fixer une limite sous **Billing → Spend limits**, pour les Workers et pour les Durable Objects. Si vous activez **Block usage**, votre BBS cesse de répondre quand il atteint la limite. Une partie de l’utilisation peut encore passer avant que le blocage prenne effet. Une limite [ne garantit donc pas une facture maximale](https://developers.cloudflare.com/billing/manage/spend-management/). Pour la plupart des BBS, une alerte est un meilleur choix.

Une fois par mois, comparez votre facture avec la [télémétrie](telemetry.md). Les deux devraient monter et descendre ensemble.

---

À lire ensuite : [s’occuper de votre BBS au quotidien](operator.md#chaque-jour) · [télémétrie](telemetry.md) · [glossaire](glossary.md) · [index de la documentation](contents.md)

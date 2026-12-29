# Votre propre BBS étape par étape

> Traduction du [texte anglais](../cloudflare.md). En cas de différence, l’anglais fait foi.

Ce guide vous mène d’un compte Cloudflare vide à un BBS qui porte votre nom. Il est écrit pour une personne qui n’a jamais utilisé Cloudflare et qui ouvre rarement un terminal. Chaque étape indique à quoi elle sert, ce qu’il faut taper et ce que vous devriez voir. Vous pouvez vous arrêter après n’importe quelle étape et revenir un autre jour.

![Dix étapes en trois groupes : se préparer, installer le bureau, ouvrir les portes](pictures/set-up.png)

**Sur cette page :** [Ce que cela coûte](#ce-que-cela-coûte) · [Ce qu’il faut avoir sous la main](#ce-quil-faut-avoir-sous-la-main) · [Les mots](#huit-mots-avant-de-commencer) · [1. Essayer chez vous](#1-essayer-chez-vous) · [2. Deux comptes](#2-ouvrir-deux-comptes) · [3. Un domaine](#3-apporter-un-domaine) · [4. Votre fichier de lieu](#4-remplir-votre-fichier-de-lieu) · [5. Le coffre-fort](#5-mettre-la-clé-du-courriel-au-coffre-fort) · [6. Les réserves](#6-créer-les-réserves) · [7. Les secrets](#7-définir-les-secrets) · [8. L’essai en ligne](#8-faire-un-essai-en-ligne) · [9. Mettre en service](#9-mettre-en-service) · [10. Ouvrir les portes](#10-ouvrir-les-portes) · [Si quelque chose ne va pas](#si-quelque-chose-ne-va-pas) · [Surveiller les dépenses](#surveiller-les-dépenses)

## Ce que cela coûte

Lisez cette partie en premier, parce que c’est la seule qui touche à votre argent. Voici les prix de Cloudflare en dollars américains, vérifiés le 28 décembre 2026.

| Quoi | Prix | Ce qu’utilise un petit BBS |
|---|---|---|
| Forfait Workers Paid | 5 $ par mois pour tout le compte | Le forfait comprend 10 millions de requêtes par mois |
| Classeurs (Durable Objects) | Compris jusqu’à 1 million de requêtes, 25 milliards de lignes lues, 50 millions de lignes écrites et 5 Go par mois | Reste d’habitude dans ce qui est compris |
| Réserve (R2) | Les 10 premiers Go sont gratuits. Ensuite, 0,015 $ par Go chaque mois, et 0,0185 $ pour un abonnement qui commence en 2027 | Gratuit tant que vos membres n’ont pas envoyé beaucoup de fichiers |
| Domaine | Varie selon le nom et se paie à l’année | Un domaine |
| Courriels (Resend) | Voir [leur page de prix](https://resend.com/pricing) | Un courriel pour chaque connexion |

Vous avez besoin du forfait payant, parce que la partie du BBS qui compte les visites utilise une fonction que le forfait gratuit n’offre pas. Un groupe d’amis doit prévoir les 5 $ et le domaine. Nous n’avons pas mesuré toutes les sortes de BBS. Regardez donc votre propre facture pendant le premier mois. À l’autre bout de l’échelle, la page [Capacité](../capacity.md) (en anglais) estime le coût à environ 487 $ par mois pour 100 000 membres.

Les prix à jour sont sur les pages de Cloudflare : [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) et [R2](https://developers.cloudflare.com/r2/pricing/).

## Ce qu’il faut avoir sous la main

Réunissez ces choses avant l’étape 2. Vous n’aurez rien à chercher en cours de route.

- [ ] Un ordinateur où vous avez le droit d’installer des programmes, avec Node.js 24 et git
- [ ] Une adresse courriel que vous lisez, pour devenir le premier exploitant
- [ ] Une carte de paiement, pour le forfait Workers et pour R2
- [ ] Un nom pour votre BBS et le domaine où il se trouvera
- [ ] Le mot de passe de l’entreprise où vous avez acheté le domaine, si vous en avez déjà un
- [ ] Un gestionnaire de mots de passe, pour les secrets de l’étape 7

[L’aide-mémoire](cheat-sheet.md) réunit toutes les commandes sur une page, pour le jour où vous reviendrez.

## Huit mots avant de commencer

Cloudflare a son propre vocabulaire. Imaginez votre BBS comme un bureau et chaque mot devient un objet ordinaire.

![Huit mots de Cloudflare, chacun avec sa place dans un bureau](pictures/cloudflare-words.png)

Les autres mots sont dans [le glossaire](glossary.md).

## 1. Essayer chez vous

*Gratuit. Sans compte.*

Suivez [Faire fonctionner le BBS sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur). Vous allez installer Node.js et git, copier le BBS et le visiter avec un membre inventé. Cela prouve que votre ordinateur est prêt et vous montre ce que vous allez mettre en ligne.

**Vous devriez voir** le Bureau d’Alex Grant. Quand vous avez fait le tour, appuyez sur Ctrl+C dans le terminal pour arrêter.

**Un mot sur le terminal.** Vous tapez une ligne, vous appuyez sur Entrée et vous attendez le retour de l’invite avant de taper la suivante. Toutes les commandes ci-dessous se tapent dans le dossier `board`. Si vous avez fermé le terminal, ouvrez-le de nouveau et tapez d’abord `cd board`, ou `cd` suivi du chemin du dossier.

## 2. Ouvrir deux comptes

**Cloudflare** fait fonctionner le BBS. Créez un compte sur [dash.cloudflare.com](https://dash.cloudflare.com). Faites ensuite deux choix dans son tableau de bord :

1. Ouvrez **Workers & Pages**, trouvez les forfaits et choisissez **Workers Paid**.
2. Ouvrez **R2 Object Storage** et activez-le. Cloudflare demande une carte de paiement même si les 10 premiers Go sont gratuits.

**Resend** livre les courriels de connexion. Créez un compte sur [resend.com](https://resend.com). Laissez la page ouverte, parce que vous y reviendrez deux fois.

Activez la connexion en deux étapes pour les deux comptes. Toute personne qui peut y entrer a le contrôle de votre BBS.

## 3. Apporter un domaine

Un domaine est l’adresse que les gens tapent, comme `example.com`. Le BBS se trouvera à un nom placé devant, comme `bbs.example.com`.

**Si vous n’en avez pas,** achetez-le dans le tableau de bord de Cloudflare, dans la section d’enregistrement des domaines. Il est alors déjà relié et vous pouvez passer à la partie sur Resend.

**Si vous en avez un dans une autre entreprise,** reliez-le :

1. Dans le tableau de bord, choisissez **Onboard a domain** et tapez votre domaine, sans `www`.
2. Choisissez le forfait **Free**. Il suffit et il est distinct du forfait Workers de l’étape 2.
3. Cloudflare montre les enregistrements qu’il a trouvés. Comparez-les avec ceux de votre entreprise actuelle. Si vous utilisez déjà ce domaine pour le courriel ou pour un site, vérifiez qu’il ne manque rien, parce que ces enregistrements seront ceux qui comptent.
4. Cloudflare vous donne deux serveurs de noms (*nameservers*), qui ressemblent à `ada.ns.cloudflare.com`. Allez sur le site de l’entreprise où vous avez acheté le domaine. Si un réglage nommé DNSSEC est activé, désactivez-le. Remplacez ensuite les serveurs de noms par les deux de Cloudflare.
5. Attendez que le domaine affiche **Active**. Cela prend souvent quelques minutes et peut prendre une journée.

**Présentez ensuite votre domaine à Resend.** Dans Resend, ajoutez votre domaine. Le site montre quelques enregistrements DNS, qui prouvent que le domaine est à vous et qui aident vos courriels à arriver dans la boîte de réception. Dans Cloudflare, ouvrez votre domaine, puis **DNS**, et ajoutez chaque enregistrement exactement comme Resend le montre. Retournez dans Resend et demandez la vérification.

**Vous devriez voir** « Active » dans Cloudflare et « Verified » dans Resend. Attendez d’avoir les deux avant de continuer. Un courriel ne part pas d’un domaine qui n’est pas vérifié.

## 4. Remplir votre fichier de lieu

Le BBS a besoin de savoir où il se trouvera. Cette information va dans un petit fichier, qui reste sur votre ordinateur et en dehors du dossier `board`. Quand vous mettrez le BBS à jour plus tard, votre fichier ne sera pas touché.

1. Créez un dossier à côté de `board`, par exemple `my-board`.
2. Copiez-y `tools/release/place.example.json` et nommez la copie `place.json`.
3. Ouvrez-la dans un éditeur de texte brut et changez ces lignes.

| Ligne | Ce qu’il faut écrire |
|---|---|
| `account` | Le numéro de votre compte Cloudflare. Dans le tableau de bord, appuyez sur Ctrl+K (Cmd+K sur un Mac) et cherchez **Copy account ID** |
| `host` | L’adresse de votre BBS, comme `bbs.example.com` |
| `practice` | L’adresse de votre essai, comme `bbs-next.example.com`. Elle doit être différente de `host` |
| `mail` | Le nom et l’adresse qui signent les courriels, comme `My Board <bbs@example.com>`. Le domaine est celui que Resend a vérifié |
| `vars` | Le nom du BBS, qui s’en occupe et une page où les gens peuvent vous écrire. Laissez `OPENING` à `closed` pour l’instant |
| `portal` | Remplacez toute cette ligne par `"telemetry": { "live": true },` pour avoir les graphiques sur votre BBS en service. Gardez aussi la ligne du portail seulement si vous avez déjà un portail en marche |
| `vault` | Vous la remplirez à l’étape 5 |

Chaque texte reste entre ses guillemets droits et chaque ligne se termine par une virgule, sauf la dernière. Le fichier ne contient aucune clé. Gardez-le ainsi.

Dites maintenant au terminal où se trouve le fichier. Remplacez `<your folder>` par le chemin complet du dossier `my-board`.

Sur un Mac ou sous Linux :

```sh
export BBS_PLACE="<your folder>/place.json"
```

Sous Windows, dans PowerShell :

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

Le terminal oublie cette ligne quand vous le fermez. Tapez-la de nouveau chaque fois que vous revenez.

## 5. Mettre la clé du courriel au coffre-fort

Votre BBS a besoin d’une clé pour demander à Resend de livrer un courriel. La clé va directement dans le coffre-fort de Cloudflare, le **Secrets Store**. Une fois qu’elle y est, personne ne peut la relire, vous y compris.

Laissez d’abord l’outil de Cloudflare entrer dans votre compte. Une page s’ouvre dans votre navigateur et demande votre permission.

```
npx wrangler login
```

Vérifiez que cela a fonctionné :

```
npx wrangler whoami
```

**Vous devriez voir** le nom de votre compte et le numéro que vous avez écrit à `account` dans `place.json`. Si le numéro est différent, vous êtes entré dans un autre compte.

Créez ensuite le coffre-fort. Un compte n’en a qu’un seul. Si le vôtre en a déjà un, sautez cette ligne et prenez son numéro, que vous trouvez avec `npx wrangler secrets-store store list --remote`.

```
npx wrangler secrets-store store create "my-board" --remote
```

**Vous devriez voir** un long numéro, l’identifiant (ID) du coffre-fort. Écrivez-le dans `place.json`, à `vault.store`.

Choisissez maintenant un nom pour la clé, sans espaces, comme `resend__my-board`. Écrivez ce nom à `vault.mail`. Allez ensuite dans Resend, créez une clé d’API qui permet seulement d’envoyer et copiez-la. Resend la montre une seule fois.

Dans la commande suivante, mettez l’identifiant du coffre-fort à la place de `<number of the store>`. Si vous avez choisi un autre nom pour la clé, mettez-le à la place de `resend__my-board`.

```
npx wrangler secrets-store secret create "<number of the store>" --name "resend__my-board" --scopes workers --remote
```

La commande demande la valeur. Collez la clé à ce moment et appuyez sur Entrée. Ne mettez pas la clé dans la commande elle-même, parce que le terminal se souvient de ce que vous tapez.

## 6. Créer les réserves

Votre BBS a besoin de quatre buckets : deux pour le BBS en service et deux pour l’essai.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

Demandez ensuite à Cloudflare d’effacer les vieilles copies. Les copies du BBS en service partent après 30 jours et celles de l’essai après un jour.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**Vous devriez voir** les quatre noms sous **R2 Object Storage**. Ouvrez les deux buckets dont le nom contient `copies` et vérifiez que chacun a sa règle. Les deux buckets `files` ne doivent avoir aucune règle de ce genre, parce que les photos de vos membres s’y trouvent.

## 7. Définir les secrets

Un secret est un réglage qu’un seul Worker peut lire. Le BBS en utilise quelques-uns pour sceller les adresses et pour signer les sessions. Chacun est une longue ligne de caractères au hasard. Cette commande en écrit une pour vous :

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Lancez-la de nouveau pour chaque secret qui demande une ligne au hasard. N’utilisez jamais deux fois la même et enregistrez chacune dans un gestionnaire de mots de passe au fur et à mesure.

> [!IMPORTANT]
> `NAMES_SECRET_1` scelle les adresses courriel de vos membres. Si vous le perdez, le BBS ne peut plus les ouvrir et personne ne peut réparer cela. Enregistrez-le avant de faire quoi que ce soit d’autre.

Pour le BBS en service :

| Commande | Ce qu’il faut coller |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | une ligne au hasard |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | une autre ligne au hasard |
| `npx wrangler secret put OPERATORS --name ll-bbs` | votre adresse courriel. Pour plusieurs exploitants, mettez une virgule entre les adresses |
| `npx wrangler secret put INVITED --name ll-bbs` | les adresses qui peuvent entrer avant l’ouverture, avec des virgules. Vous pouvez sauter celui-ci |

Pour l’essai, avec d’autres lignes au hasard :

| Commande | Ce qu’il faut coller |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | une ligne au hasard |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | une autre ligne au hasard |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | votre adresse courriel |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | une autre ligne au hasard |

La première fois, Wrangler affiche « There doesn’t seem to be a Worker called… » (il ne trouve aucun Worker de ce nom) et propose de le créer. Répondez oui. Il en crée un vide, que la mise en ligne remplira.

**Vous devriez voir** les noms, et jamais les valeurs, quand vous demandez la liste :

```
npx wrangler secret list --name ll-bbs
```

## 8. Faire un essai en ligne

Chaque version passe d’abord par un essai. Le lieu d’essai a sa propre adresse et ses propres classeurs. Un remplaçant y joue le rôle du service de courriel et aucun vrai courriel ne part.

![Une version va de votre ordinateur au lieu d’essai, puis au BBS en service, et elle peut revenir](pictures/release.png)

Commencez par une exécution qui n’envoie rien. Elle construit le BBS et lance tous les tests. Donnez-lui donc plusieurs minutes.

```
node publish.mjs next --dry-run
```

**Vous devriez voir** `Nothing was sent.` (rien n’a été envoyé) vers la fin. Mettez ensuite l’essai en ligne :

```
node publish.mjs next --go --first "a new board"
```

Si la commande répond `refused` (refusé), elle donne toutes les raisons d’un coup, en mots simples. Corrigez-les et relancez-la. Rien n’a été mis en ligne.

Ouvrez l’adresse de votre essai dans un navigateur. Une nouvelle adresse peut prendre quelques minutes avant de répondre. Vous devriez voir le BBS.

## 9. Mettre en service

Quand l’essai vous convient, mettez la même version en ligne sur le BBS en service.

```
node publish.mjs live --go --first "a new board"
```

Ouvrez votre propre adresse, choisissez **Se connecter…** et écrivez l’adresse que vous avez donnée dans `OPERATORS`. Cette fois, un vrai courriel part. Suivez son lien, choisissez un pseudonyme et vous voilà le premier membre de votre BBS.

**Vous devriez voir** **Services → Console de l’exploitant** dans les menus. Cela vous indique que le BBS vous reconnaît comme son exploitant.

Utilisez `--first` cette fois seulement. Les versions suivantes partent avec `node publish.mjs next --go`, puis `node publish.mjs live --go`.

## 10. Ouvrir les portes

Le BBS est encore fermé. Seules votre adresse et celles de `INVITED` permettent de s’inscrire. Prenez le temps de faire ces quatre choses.

1. Lisez `/terms` et `/privacy` sur votre BBS. Ces pages décrivent comment ce code se comporte et les lois de votre pays peuvent en demander davantage.
2. Écrivez un premier message dans une ou deux discussions, pour que les visiteurs ne trouvent pas une pièce vide.
3. Invitez deux ou trois personnes au moyen de `INVITED` et regardez-les se connecter.
4. Lisez [Chaque jour](operator.md#chaque-jour) dans le guide de l’exploitant, pour que le premier signalement ne vous prenne pas par surprise.

Changez ensuite un seul mot dans `place.json` :

```
"OPENING": "open"
```

Refaites la mise en ligne sur `next`, puis sur `live`. Le BBS inscrit sa date d’ouverture et tout le monde peut s’inscrire.

## Si quelque chose ne va pas

| Ce que vous voyez | Ce que cela veut dire d’habitude | Que faire |
|---|---|---|
| `command not found: npx` ou `node` | Node.js est absent, ou le terminal était ouvert pendant que vous l’installiez | Fermez le terminal, ouvrez-le de nouveau et installez Node.js 24 si l’erreur continue |
| `npm.ps1 cannot be loaded`, sous Windows | PowerShell ne permet pas ce genre de script | Tapez `npm.cmd` à la place de `npm` et `npx.cmd` à la place de `npx` |
| `BBS_PLACE names no file` | Le terminal a oublié où se trouve votre fichier de lieu | Tapez de nouveau la ligne de l’étape 4 |
| `the file of the place is not JSON` | Une virgule ou un guillemet manque, ou un guillemet est courbe | Comparez votre fichier avec l’exemple, ligne par ligne |
| `refused`, avec une liste | Quelque chose dans les réglages n’est pas prêt | Lisez chaque ligne. Elle nomme ce qui manque |
| L’adresse de l’essai ne s’ouvre pas | La nouvelle adresse n’est pas encore connue partout | Attendez dix minutes et essayez à partir d’un téléphone |
| Une page qui dit que le service n’est pas prêt (503) | Un secret manque | Lancez la commande `secret list` pour `ll-bbs` et `ll-bbs-seal`, puis comparez avec l’étape 7 |
| Aucun courriel n’arrive | Le domaine n’est pas vérifié dans Resend, la clé est fausse ou le courriel est dans les indésirables | Suivez [Quand un courriel de connexion n’arrive pas](operator.md#quand-un-courriel-de-connexion-narrive-pas) |
| Quelqu’un à l’étranger lit que le BBS est fermé dans son pays | Le code refuse sept provenances : la Russie, le Bélarus, l’Iran, la Corée du Nord, Cuba, la Syrie et le réseau Tor | La liste est dans [countries.ts](../../workers/bbs/src/public/countries.ts) |
| Aucune Console de l’exploitant | L’adresse dans `OPERATORS` est différente de celle que vous avez utilisée | Corrigez-la comme dans [Ajouter ou retirer un exploitant](operator.md#ajouter-ou-retirer-un-exploitant) |

Si vous êtes encore bloqué, ouvrez une demande avec le [formulaire de défaut](../../.github/ISSUE_TEMPLATE/fault.md) (en anglais). Dites à quelle étape vous étiez et copiez le message que vous avez vu. Ne collez jamais une clé, un secret ou un lien de connexion.

## Surveiller les dépenses

Faites ceci le premier jour. Dans le tableau de bord de Cloudflare, ouvrez **Manage Account → Billing → Billable Usage** et choisissez **Budget alerts**. Cloudflare crée une alerte à 10 $ pour beaucoup de nouveaux comptes. Si vous n’en avez aucune, choisissez **Set Budget Alert** et écrivez un montant. L’alerte vous envoie un courriel et n’arrête rien. Cloudflare compte une fois par jour et le courriel peut donc arriver un jour plus tard.

Il existe un outil plus fort sous **Billing → Spend limits**, pour les Workers et pour les Durable Objects. Quand **Block usage** est activé, votre BBS cesse de répondre une fois la limite atteinte. Des dépenses peuvent encore passer avant que le blocage prenne effet. Une limite [ne garantit donc pas une facture maximale](https://developers.cloudflare.com/billing/manage/spend-management/). Une alerte convient mieux à la plupart des BBS.

Une fois par mois, comparez la facture avec [la télémétrie](telemetry.md). Les deux devraient évoluer ensemble.

---

À lire ensuite : [s’occuper de votre BBS](operator.md#chaque-jour) · [télémétrie](telemetry.md) · [glossaire](glossary.md) · [table des matières](contents.md)

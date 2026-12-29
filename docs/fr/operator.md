# Le guide de l’exploitant

> Traduction du [texte anglais](../operator.md). Si les deux textes diffèrent, suivez le texte anglais.

![Une nouvelle version va de votre ordinateur au BBS d’essai, puis au BBS en service. Vous pouvez revenir à la version précédente](pictures/release.png)

Ce guide s’adresse à la personne qui s’occupe d’un BBS. Il explique comment le mettre en ligne, prendre soin de ses membres, le mettre à jour et le réparer quand quelque chose tombe en panne.

**Sur cette page :** [Choisir le bon BBS](#choisir-le-bon-bbs) · [Mettre un BBS en ligne](#mettre-un-bbs-en-ligne) · [Chaque jour](#chaque-jour) · [Partager un lien](#partager-un-lien) · [Ajouter ou retirer un exploitant](#ajouter-ou-retirer-un-exploitant) · [Mettre une nouvelle version en ligne](#mettre-une-nouvelle-version-en-ligne) · [Les réglages de la télémétrie](#les-réglages-de-la-télémétrie) · [Revenir à la version précédente](#revenir-à-la-version-précédente) · [Quand quelque chose ne va pas](#quand-quelque-chose-ne-va-pas) · [Les sauvegardes](#les-sauvegardes)

## Choisir le bon BBS

Le même code fonctionne à trois endroits. Essayez un changement sur votre ordinateur, puis sur le BBS d’essai, puis sur le BBS en service.

| BBS | D’où viennent ses réglages | Ce qui fonctionne |
|---|---|---|
| [Sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur) | L’outil d’essai crée des réglages temporaires | Le BBS, le « seal » (le programme qui chiffre les adresses et envoie les courriels) et la télémétrie. Un remplaçant prend la place du service de courriel, du Secrets Store et du portail |
| BBS d’essai, en ligne (`next`) | Votre fichier `place.json`, combiné avec les réglages d’essai de chaque Worker | Le BBS, le seal, la télémétrie et le remplaçant, qui garde les courriels au lieu de les envoyer. Il joue aussi le rôle du portail, si vous en avez configuré un |
| BBS en service (`live`) | Votre fichier `place.json`, qui remplace les réglages par défaut | Le BBS et le seal, qui utilise le Secrets Store et Resend. Le portail et la [télémétrie](#les-réglages-de-la-télémétrie) sont facultatifs |

## Mettre un BBS en ligne

Voici la version courte, pour les personnes qui connaissent Cloudflare. Si ce n’est pas votre cas, [Votre propre BBS, étape par étape](cloudflare.md) explique chaque étape et ce que vous devriez voir.

Vous avez besoin d’un compte Cloudflare avec un domaine et d’un compte chez Resend, qui achemine les courriels. Vérifiez les prix des deux selon l’utilisation que vous prévoyez.

### 1. Votre fichier de réglages

Copiez [l’exemple](../../tools/release/place.example.json) dans un dossier à l’extérieur du dépôt, nommez-le `place.json` et remplacez chaque valeur d’exemple par la vôtre. [L’outil de mise en ligne](../../tools/release/settings.ts) refuse les valeurs d’exemple. N’écrivez jamais de clé dans ce fichier.

Le BBS en service et le BBS d’essai ont besoin d’adresses différentes, et celle du BBS en service ne peut pas être un sous-domaine de celle du BBS d’essai.

| Ligne | Ce que c’est |
|---|---|
| `account` | L’identifiant de votre compte Cloudflare |
| `host` | L’adresse de votre BBS en service |
| `practice` | L’adresse de votre BBS d’essai, où chaque version va d’abord |
| `mail` | Le nom et l’adresse d’où partent les courriels. Le domaine doit être vérifié chez Resend |
| `vault.store` | L’identifiant de votre Secrets Store |
| `vault.mail` | Le nom de votre clé de Resend dans le Secrets Store |
| `vars` | Le nom du BBS, qui s’en occupe, la page de contact et si le BBS est ouvert |
| `portal` | Un site Web facultatif, à vous, que les membres peuvent relier au BBS. Voir [la ligne du portail](#la-ligne-du-portail) |
| `telemetry.live` | `true` pour avoir la télémétrie sur le BBS en service |
| `log` | Le dossier, à côté de ce fichier, où les mises en ligne sont notées |

Dans `vars`, vous pouvez remplacer un texte par un autre texte, ou un nombre par un autre nombre. L’adresse, la page de contact, l’expéditeur et le portail ont leurs propres lignes. Les listes et les réglages imbriqués, comme `LIMITS`, sont dans [les réglages du BBS](../../workers/bbs/wrangler.jsonc). Changez-les à cet endroit et faites un commit du changement.

Vous pouvez aussi placer deux fichiers à côté de `place.json` :

- `Life-and-Logic-BBS-User-Guide.pdf` remplace le PDF que les membres peuvent télécharger. Le PDF par défaut ne mentionne l’adresse d’aucun BBS. Le [Guide d’utilisation à l’écran](../../workers/bbs/app/guide/reader.ts) ne change pas et montre l’adresse de votre BBS.
- `portal-site.png` remplace l’icône du site du portail. Ce doit être un PNG de 96 pixels sur 96.

Dites ensuite au terminal où se trouve le fichier de réglages. Dans bash ou zsh :

```sh
export BBS_PLACE="<your folder>/place.json"
```

Dans PowerShell :

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

#### La ligne du portail

Le portail est un Worker du même compte Cloudflare. La ligne a six valeurs.

| Valeur | Ce que c’est |
|---|---|
| `service` et `entrypoint` | Le Worker et le point d’entrée que le BBS appelle |
| `name` | Le nom que voient les membres |
| `page` | La page où un membre relie son agent |
| `home` | La page où un agent accepte de nouvelles conditions |
| `live` | Si le BBS en service utilise le portail |

Un exploitant choisit les dossiers du portail dans **Personnaliser ce BBS**. L’icône du portail paraît sur le Bureau quand le portail est configuré et que le membre peut voir un BBS qui a un dossier du portail. Si un raccourci s’y trouve déjà, le raccourci reste.

### 2. La clé de Resend

Créez d’abord le Secrets Store, puis enregistrez-y la clé. Remplacez les textes entre guillemets par le nom du Secrets Store, son identifiant et le nom que vous avez écrit à `vault.mail`. La dernière commande demande la clé séparément. Ainsi, elle ne paraît jamais dans la ligne de commande.

```
npx wrangler login
npx wrangler secrets-store store create "<name>" --remote
npx wrangler secrets-store secret create "<ID of the store>" --name "<vault.mail>" --scopes workers --remote
```

### 3. Les buckets

Chaque BBS en ligne a besoin de deux buckets, un pour les fichiers et un pour les sauvegardes. Les sauvegardes du BBS en service sont supprimées après 30 jours, comme [le guide des données](../data.md) (en anglais) le promet aux membres. Celles du BBS d’essai sont supprimées après un jour.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

Vérifiez dans R2 que chaque règle a le bon nombre de jours et couvre tout le bucket. [L’outil de mise en ligne](../../tools/release/road.ts) vérifie seulement qu’une règle de suppression existe et qu’elle est activée. Il ne remarquera donc pas un mauvais nombre.

### 4. Les secrets

`OPERATORS` et `INVITED` sont des listes d’adresses. Chacun des autres secrets est une suite aléatoire d’au moins 32 caractères, différente chaque fois. Gardez une copie de `NAMES_SECRET_1` en lieu sûr, parce que les adresses courriel conservées ne peuvent pas être déchiffrées sans lui.

| Worker | Secret | Ce qu’il fait |
|---|---|---|
| `ll-bbs-seal` | `NAMES_SECRET_1` | Chiffre les adresses courriel |
| `ll-bbs` | `SESSION_SECRET_1` | Signe les sessions et les liens de connexion |
| `ll-bbs` | `OPERATORS` | Donne les adresses des exploitants, séparées par des virgules |
| `ll-bbs` | `INVITED` | Donne les adresses qui peuvent s’inscrire pendant que le BBS est fermé, séparées par des virgules. Facultatif |

```
npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal
```

Faites de même pour le BBS d’essai, avec `ll-bbs-seal-next`, `ll-bbs-next` et d’autres valeurs. Le remplaçant, `ll-bbs-stand-in-next`, a un seul secret, `SEED`.

Si vous voyez `SECRET_MISSING`, un secret n’est pas défini. [La section « Service access »](../../SECURITY.md#service-access) (en anglais) dit quelle partie du BBS s’arrête dans chaque cas. Demandez la liste des noms que contient le Worker, avec `ll-bbs-seal` pour le seal :

```
npx wrangler secret list --name ll-bbs
```

Remettez le secret manquant avec sa valeur d’origine. Ensuite, [vérifiez la version en service](#vérifier-la-version-en-service) et notez la nouvelle version, comme après [un changement d’exploitant](#ajouter-ou-retirer-un-exploitant).

### 5. La première mise en ligne

Faites un commit de vos fichiers, puis commencez par une simulation, qui construit le BBS sans l’envoyer. Envoyez-le sur le BBS d’essai, regardez le résultat et envoyez le même commit sur le BBS en service. Utilisez `--first` seulement pour un BBS qui n’a encore aucune mise en ligne.

```sh
node publish.mjs next --dry-run
node publish.mjs next --go --first "a new board"
node publish.mjs live --go --first "a new board"
```

Une simulation accepte des fichiers qui ne sont pas encore dans un commit. Une vraie mise en ligne les refuse. Elle vérifie les réglages, les secrets, les buckets et les mises en ligne passées de chaque Worker, puis donne tous les problèmes dans une même liste. Si le même commit a réussi les vérifications il y a moins de 12 heures avec la même version de Node.js, elle reprend ce résultat. Une mise en ligne sur le BBS en service vérifie aussi que chaque Worker a réussi sur le BBS d’essai.

### 6. Ouvrir le BBS

Un nouveau BBS est fermé. Seules les adresses dans `OPERATORS` et `INVITED` permettent de s’inscrire. Connectez-vous avec votre propre adresse et faites le tour. Babillards contient huit icônes, et les six salons de langue sont dans **Language Rooms**. Soutien se trouve à l’Accueil et dans le menu Aide. Communauté montre les [BBS qu’un membre peut trouver](../areas/conf.md) (en anglais).

Lisez `/terms` et `/privacy` avant l’ouverture. Ces pages décrivent ce code tel qu’il est, et les lois de votre pays peuvent en demander davantage.

Pour ouvrir le BBS à tout le monde, écrivez `"OPENING": "open"` dans les `vars` de `place.json` et mettez une nouvelle version en ligne. À la visite suivante, le BBS inscrit sa date d’ouverture et publie une première annonce à l’Accueil. La fenêtre Nouvelles a ses propres annonces.

### Quand un courriel de connexion n’arrive pas

La confirmation sur la page veut seulement dire que le BBS a reçu la demande. Vérifiez d’abord l’adresse, si elle a le droit de s’inscrire et si la page demande à la personne d’attendre. Si la personne redemande un lien avant la fin de l’attente, il est possible que le BBS n’envoie pas d’autre courriel.

| Ce que vous trouvez | Que faire |
|---|---|
| Le seal ne peut pas chercher l’adresse | Vérifiez les [réglages dont il a besoin](../../SECURITY.md#service-access). Quand il fonctionne de nouveau, demandez un nouveau lien |
| Le journal dit `UNEXPECTED` avec `ask-link` | Le BBS n’a pas pu chercher l’adresse ou joindre les données du membre. Si aucune demande n’a été enregistrée pour ce membre, redemandez un lien après l’attente |
| Le journal dit `COUNT_REACHED` avec `links-of-one` | Cette adresse a atteint sa limite pour la journée. Utilisez un lien déjà envoyé, ou redemandez-en un quand la limite le permettra |
| Le journal dit `VENDOR_REFUSED` | Resend a refusé le courriel. Vérifiez le journal du seal, son accès au Secrets Store, le domaine d’envoi et votre quota chez Resend. Si le problème est temporaire, le BBS réessaie |
| Le journal dit `OWED_REFUSED` | Le courriel a été refusé définitivement. Corrigez la cause et demandez un nouveau lien |

`LIMITS.letters` est le nombre de courriels que le BBS peut envoyer chaque jour. Donnez-lui un nombre entier de 1 à 100 000 que votre forfait chez Resend permet.

- Les nouveaux membres peuvent utiliser jusqu’aux trois quarts de ce nombre.
- Chaque adresse peut recevoir 20 liens par jour.
- Les dix premiers liens de chaque exploitant viennent d’une réserve séparée. Les exploitants peuvent donc encore se connecter quand le nombre du jour est épuisé.
- Les alertes aux exploitants ne comptent pas dans la limite. Prévoyez-leur de la place dans votre forfait.

## Chaque jour

![La Console de l’exploitant, avec les signalements au milieu et les réglages en dessous](pictures/screen-console.png)

Choisissez **Services → Console de l’exploitant**. Vous y trouverez les signalements, les membres, les avis, les réglages et le journal.

| Ce que vous voulez faire | Où le faire |
|---|---|
| Répondre à un signalement | **Signalements à décider**. Choisissez une décision et écrivez votre motif. Le membre qui a fait le signalement reçoit la réponse |
| Retirer, replier ou montrer de nouveau un élément | Dans le signalement qui le concerne |
| Suspendre un membre, pour quelques jours ou jusqu’à votre décision | **Membres**, ou le signalement. Ce membre peut encore copier et supprimer son compte |
| Exclure une adresse | **Membres**, ou le signalement. Le compte se ferme et personne ne peut plus s’inscrire avec cette adresse |
| Lever l’exclusion d’une adresse | **Membres**. Si le compte n’existe plus, tapez l’adresse |
| Annoncer quelque chose à tout le monde | **Avis à tous**. L’avis paraît sur chaque page ouverte |
| Arrêter les inscriptions pendant un temps | Le réglage des inscriptions. Il retient aussi les personnes qui ont un lien et n’ont pas encore choisi de pseudonyme. Les adresses dans `OPERATORS` et `INVITED` peuvent encore s’inscrire |
| Lire les premiers messages des nouveaux membres avant leur publication | Le réglage qui les fait attendre |
| Voir qui a décidé quoi | Le journal |

Chaque décision demande un motif, qui est inscrit au journal. Le journal note aussi chaque fois qu’un exploitant ouvre un message privé, un message de babillard ou une ligne de clavardage qui a été signalé, et la console n’a aucune commande pour le modifier.

Les personnes concernées peuvent lire vos motifs. N’y écrivez donc pas de noms. Si vous le faites, le journal remplace les noms qu’il reconnaît par des numéros de membre et cache les adresses courriel.

### Les comptes et l’accès

**Un signalement qui vise un exploitant.** Un exploitant peut fermer un signalement qui le concerne, et le journal le montre. Si vous êtes deux, laissez l’autre décider. Un exploitant ne peut pas suspendre ou exclure un autre exploitant, ni supprimer son compte, tant que l’adresse de cette personne n’a pas été retirée de `OPERATORS`.

**Retirer un élément.** Quand vous retirez un fichier, vous retirez tout le message qui le contient, avec son texte et ses autres fichiers. Le texte d’un message de babillard retiré est supprimé après 30 jours et vous ne pouvez plus le faire revenir ensuite. Une ligne de clavardage est supprimée 30 jours après avoir été écrite. Vous pouvez encore fermer un signalement sur un texte qui a disparu.

**Exclure une adresse.** Une exclusion s’applique à une seule adresse. La même personne peut revenir avec une autre, ou avec une variante comme `name+tag@example.com`. Si cela arrive, faites attendre les premiers messages des nouveaux membres ou arrêtez les inscriptions pendant un temps.

**Suspendre un membre.** Un membre suspendu peut supprimer son compte, puis s’inscrire de nouveau avec la même adresse. Si vous voulez tenir cette adresse à l’écart, excluez-la pendant que le compte existe encore.

**Mettre fin à un compte.** Si vous supprimez le compte d’un membre suspendu, il reçoit votre motif dans son dernier courriel. Son nom est ensuite remplacé par « Ancien membre » dans les motifs que gardent le journal et les signalements.

**Rendre un babillard privé.** Quand un babillard devient privé, les visiteurs n’y ont plus accès. S’il est ouvert de nouveau plus tard, un exploitant peut leur redonner cet accès. Les membres qui peuvent lire un message en entier peuvent en ouvrir les fichiers. Les visiteurs et les membres suspendus peuvent seulement en lire le texte.

**Quand une personne exclue vous écrit.** Elle peut vous demander une copie de son compte ou sa suppression. Pour une copie, levez l’exclusion du compte, puis suspendez-le en donnant votre motif. La personne peut alors se connecter et copier ou supprimer son compte, mais elle ne peut pas écrire. Une fois qu’elle a sa copie, excluez de nouveau l’adresse si elle doit rester à l’écart. Vous pouvez aussi supprimer le compte vous-même quand la personne le demande. Le BBS garde l’empreinte de l’adresse et l’exclusion reste donc en vigueur.

**Quand un babillard privé n’a plus personne pour s’en occuper.** Si son seul responsable est suspendu ou exclu, personne ne gère le babillard et vous ne pouvez pas l’ouvrir non plus. Une fois le compte de cette personne supprimé, la console marque le babillard « aucun responsable » dans « Messages à approuver ». Vous pouvez alors le lire et donner le rôle de responsable à quelqu’un.

### Les signalements et les réponses

Si trois membres inscrits depuis plus d’une semaine signalent le même message de babillard, la même ligne de clavardage ou le même fichier d’un babillard, le BBS replie cet élément automatiquement. Il reste replié jusqu’à votre décision. Les messages privés et les profils ne sont jamais repliés de cette façon.

Une réponse garde le titre du message et les mots qu’elle cite. Après avoir retiré un message ou l’avoir mis sous scellé, lisez les réponses placées en dessous. Signalez chacune de celles qui répètent ce qui devait partir et décidez-en de la même façon.

### Un élément qui peut nuire à un enfant

1. Le membre confirme le motif avant d’envoyer le signalement. Le BBS met l’élément sous scellé. Personne ne peut l’ouvrir à l’écran, y compris l’exploitant. Son texte reste à sa place, sous scellé, jusqu’à ce que vous inscriviez l’avis.
2. Si le signalement est une erreur, choisissez **Rendre l’élément** avant d’inscrire un avis. L’élément s’ouvre de nouveau, le journal conserve votre motif et le signalement attend une décision. Vous pouvez suspendre un membre qui abuse de ce motif.
3. Décidez sans voir l’élément. Dans le doute, gardez-le fermé et avisez la police. Inscrivez la date de l’avis. Cette inscription lance le retrait définitif de l’élément à son emplacement d’origine. Vous pouvez corriger la date tant que la boîte scellée existe.
4. Quand la police demande une copie, remettez-la avant la [fin prévue](../data.md#sealed-cases) (en anglais), même quand un juge ordonne une conservation plus longue. Vérifiez l’échéance après une inscription tardive ou une correction. Le BBS n’a aucun réglage pour une ordonnance plus longue.

L’archive est un fichier `.tar`. Même pour un signalement sur un seul fichier, elle comprend le message qui l’entoure, avec son titre, son texte, son auteur, sa destination et sa date. Dans `item.json`, `"reported": true` désigne le fichier signalé. Un fichier absent porte `"here": false` et n’a aucun octet dans l’archive. Le journal inscrit la remise avant le départ du premier octet. Seul le même exploitant peut la répéter, pendant une heure à partir de la première remise. Chaque remise s’inscrit au journal.

La console donne les étapes pour le Québec et le Canada. Le [guide](../../workers/bbs/src/words/guide.ts) indique qu’aucun juriste ne l’a révisé. Demandez un avis local avant d’ouvrir le BBS.

### Un avis de droit d’auteur

Un avis arrive par votre page de contact. Envoyez son texte au membre qui a publié, dans un message du BBS, et confirmez-le à la personne qui vous a écrit. Signalez vous-même le message avec le motif « Droit d’auteur », pour que le journal conserve le dossier et le numéro du membre. Gardez l’avis pendant six mois, ou pendant un an quand la personne va devant le tribunal et vous le dit. Les conditions le promettent. Vous pouvez aussi retirer le message.

### Les promesses qu’une personne tient

Les conditions, la page de confidentialité et le courriel envoyé à une personne exclue promettent cinq choses qu’aucun code ne fait. Vous les faites vous-même. La colonne de gauche contient les mots que les gens lisent.

| Ce que dit le BBS | Ce que vous faites |
|---|---|
| L’exploitant suspend le compte d’une personne qui semble avoir moins de 16 ans, vérifie la situation et supprime le compte si c’est le cas. | Suspendez le compte dans Membres dès que vous l’apprenez et interrogez la personne. Supprimez le compte si elle a moins de 16 ans et levez la suspension si elle a 16 ans ou plus |
| Elle vous répond par écrit dans les 30 jours. | Lisez ce qui arrive par votre page de contact au moins chaque semaine. Répondez par écrit à chaque demande sur des renseignements personnels, dans les 30 jours qui suivent son arrivée |
| Nous gardons votre avis et le numéro de membre de cette personne pendant six mois. | Gardez dans vos propres dossiers chaque avis de droit d’auteur et le numéro du membre qui a publié. Effacez les deux après six mois, ou après un an quand la personne va devant le tribunal et vous le dit |
| Nous annonçons un changement sur le babillard au moins 30 jours avant qu’il s’applique. | Écrivez une annonce dans Nouvelles qui donne le changement des conditions et sa date. Mettez les nouvelles conditions en ligne à cette date, au plus tôt 30 jours après l’annonce |
| Vous pouvez aussi nous demander une copie de votre compte ou sa suppression. | Levez l’exclusion du compte de la personne qui vous écrit, puis suspendez-le avec votre motif. Elle se connecte et prend sa copie. Supprimez le compte quand elle le demande |

## Partager un lien

Chaque adresse ouvre une fenêtre. S’il faut un compte, les visiteurs se connectent d’abord et la fenêtre s’ouvre ensuite.

| Adresse | Ce qu’elle ouvre |
|---|---|
| `/news`, `/news/4` | Les annonces, ou l’annonce 4 |
| `/board` | Babillards |
| `/board/introduce-yourself`, `/board/introduce-yourself/12` | Un babillard, ou son message 12. Voir [la liste des noms](../../workers/bbs/src/words/links.ts) |
| `/user-guide`, `/user-guide/7` | Le Guide d’utilisation, ou sa page 7 |
| `/bbs/the-night-pier` | Le BBS nommé « The Night Pier » |
| `/community`, `/chat`, `/calendar`, `/files`, `/directory`, `/search`, `/mail`, `/settings` | La fenêtre qui porte ce nom |

Un babillard que vous créez plus tard a l’adresse `/c/` suivie de son numéro.

## Ajouter ou retirer un exploitant

Changez le secret `OPERATORS`, puis notez la nouvelle version.

```
npx wrangler secret put OPERATORS --name ll-bbs
node publish.mjs live --note "a new operator" --only bbs --go
```

Ne sautez pas la deuxième commande. Sans elle, votre prochaine mise en ligne s’arrête, parce qu’elle trouve une version qui n’est pas dans la liste des mises en ligne.

Un nouvel exploitant doit se connecter de nouveau pour voir la console. Le BBS [vérifie la liste](../../workers/bbs/src/ops/gate.ts) à chaque requête, et une personne que vous retirez perd donc la console tout de suite. Gardez toujours au moins une adresse dans la liste. Si elle est vide, [le BBS cesse de répondre](../../SECURITY.md#service-access).

## Mettre une nouvelle version en ligne

Faites un commit de votre changement, envoyez-le sur le BBS d’essai (`next`), puis sur le BBS en service.

```
node publish.mjs next --go
node publish.mjs live --go
```

L’outil de mise en ligne donne à chaque changement une classe, de A à D, qui indique avec quelle sûreté le BBS peut revenir à la version précédente. Si la classe n’est pas A et que le BBS en service a déjà une mise en ligne, ajoutez à votre message de commit une ligne comme celle-ci. Elle explique ce qui resterait après un retour.

```
Stays: the new column of the reports, which the version before does not read
```

L’outil vérifie chaque Worker après l’avoir envoyé. Sur le BBS d’essai, il fait aussi une répétition : il revient à la version précédente, puis reprend la nouvelle, si une version antérieure existe et que la classe est A ou B.

### Vérifier la version en service

Comparez la version et le commit de chaque Worker dans la liste des mises en ligne avec ce qui fonctionne en ce moment.

```sh
node publish.mjs next --log
node publish.mjs live --log
```

Pour voir la version du BBS lui-même, ouvrez `/health`. Cette adresse répond avec `name`, `version` et `tag`, où le « tag » donne les 12 premiers caractères du commit. Il peut être vide si cette information manque. Contrairement au reste du BBS, `/health` répond aux visiteurs de tous les pays. Elle a quand même besoin des [réglages du BBS](../../SECURITY.md#service-access).

Si une vérification échoue après une mise en ligne, l’outil peut ramener ce Worker à sa version précédente. Il ne le fait pas pour les classes C et D, ni quand le résultat de la vérification n’est pas clair.

- `returned` veut dire que le Worker est revenu à sa version précédente.
- `stopped` veut dire que vous devez examiner chaque Worker avant de réessayer, parce que certains utilisent peut-être déjà la nouvelle version.

Quand plusieurs Workers reviennent ensemble, le remplaçant n’en fait pas partie. Un seal ou une télémétrie qui n’a qu’une seule version notée garde cette version, et le BBS revient quand même à la sienne.

Avant de changer `PATIENCE`, lisez [combien de temps le BBS attend un objet](../architecture.md#request-path) (en anglais). Sa valeur en ligne est 1.

## Les réglages de la télémétrie

[Le guide de la télémétrie](telemetry.md) explique les trois pages, ce que veut dire chaque chiffre et ce qu’il faut en faire. Cette section traite des réglages et des pannes.

Le BBS d’essai a toujours la télémétrie. Pour l’avoir sur le BBS en service, ajoutez ce champ à `place.json` et mettez une nouvelle version en ligne.

```
"telemetry": { "live": true }
```

Elle n’a besoin ni d’un secret ni d’une adresse publique. Pour la désactiver, mettez `false` à la place et mettez une nouvelle version en ligne.

Si vous revenez à une version du BBS qui date d’avant l’activation de la télémétrie, la fenêtre disparaît, mais le décompte continue. La mise en ligne suivante remet les deux d’accord.

| Ce que vous voyez | Ce qu’il faut vérifier |
|---|---|
| Il n’y a pas de bouton Télémétrie | Si vous êtes connecté comme exploitant et si la télémétrie est activée sur le BBS en service |
| Certaines colonnes sont vides | Quand le décompte a commencé, parce que les périodes précédentes n’ont aucun chiffre. Des lots perdus peuvent aussi laisser un trou. Cherchez `STORE_FAILED` sur `Counts` avant de conclure que le BBS était inaccessible |
| Les totaux des objets ou des fichiers sont anciens | Quand le dernier [décompte de la nuit](../architecture.md#what-is-counted) s’est terminé. `Watch` envoie les totaux d’une nuit seulement quand il a tout parcouru |
| Il n’y a pas d’entrée `job: sweep` récente dans le journal | Si le BBS a reçu des requêtes dernièrement. Une fois par heure, cette tâche inscrit au journal le nombre de requêtes de la dernière heure et supprime les chiffres trop anciens. Elle s’arrête quand il ne reste plus de chiffres |

## Revenir à la version précédente

```
node publish.mjs live --back
node publish.mjs live --back --go --why "<the reason>"
```

La première commande montre à quelle version vous reviendriez. Si c’est la bonne, lancez la deuxième avec votre raison. Un retour change la version qui fonctionne. Les messages, les membres et les fichiers restent comme ils sont.

## Quand quelque chose ne va pas

Le BBS envoie un courriel aux exploitants quand une nouvelle sorte de problème apparaît, et la première fenêtre de la console montre les problèmes qui ne sont pas encore réglés. Après cinq alertes de signalement en une heure, le prochain signalement ordinaire attend. Un signalement sur un élément qui peut nuire à un enfant n’attend jamais, mais il compte parmi ces cinq alertes.

| Ce que dit le courriel (en anglais) | Que faire |
|---|---|
| Certaines requêtes sont restées sans réponse | Lisez le journal du Worker à ce moment-là. Si le problème a commencé avec une mise en ligne, revenez à la version précédente |
| Du travail attend depuis plus d’une heure | Cherchez `OWED_LATE` et `JOB_FAILED` dans le journal. Le travail est enregistré et le BBS réessaie |
| La sauvegarde de la nuit a échoué | Regardez le bucket des sauvegardes. Le BBS refait un essai chaque heure |
| Un objet est trop gros pour la sauvegarde de la nuit | Il n’a pas de nouvelle sauvegarde, et la dernière sera supprimée selon la [règle du bucket](#3-les-buckets). Si c’est un babillard, ouvrez-en un deuxième pour les nouveaux messages, comme l’explique [Capacité](../capacity.md) (en anglais). Le BBS réessaie chaque nuit, et ce babillard peut cesser de répondre pendant 20 secondes au plus durant une grosse sauvegarde |
| Aucune sauvegarde n’est assez récente | Regardez le bucket des sauvegardes et le journal du Worker |
| Un même endroit a demandé des liens de connexion jusqu’à sa limite | Rien, sauf si cela dure. Regardez alors les signalements et les comptes créés ce jour-là |
| Les courriels du jour sont épuisés | Augmentez `LIMITS.letters` si votre forfait chez Resend le permet, ou attendez au lendemain. Les exploitants ont une [réserve séparée](#quand-un-courriel-de-connexion-narrive-pas) |

Une fois par semaine, cherchez `CEILING_NEAR` dans le journal du Worker. Ce mot veut dire qu’un objet a atteint la moitié d’une de ses limites. [Capacité](../capacity.md) dit quoi faire.

## Les sauvegardes

Chaque nuit, le BBS sauvegarde chaque Durable Object qui [a cette fonction](../../workers/bbs/src/kept.ts) et qui a changé. Si rien ne change, il refait la sauvegarde après 14 jours. `Access`, `Watch`, `Tries` et `PrintIndex` ne sont pas sauvegardés. La sauvegarde d’un membre laisse de côté les sessions, les liens de connexion et la liaison avec le portail. Les sauvegardes donnent la liste des fichiers, et les fichiers eux-mêmes restent dans le bucket `FILES`.

Aucune commande ne restaure un BBS en service. Si vous voulez compter sur les sauvegardes, écrivez votre propre procédure et répétez-la d’abord sur le BBS d’essai. Les [fonctions qui lisent une sauvegarde](../../hub-core/object/copy.ts) travaillent sur un objet à la fois.

1. Trouvez la classe de l’objet, son nom et le moment auquel vous voulez revenir. Vérifiez quelles sauvegardes existent et lesquels de ses fichiers sont encore dans `FILES`. Utilisez `loadCopy` pour une sauvegarde enregistrée, ou `returnTo` pour n’importe quel moment des 30 derniers jours.
2. Gardez l’objet fermé. Lisez `copyState` et attendez la fin du chargement et des changements aux tables.
3. Établissez ce qui s’est passé après la sauvegarde : les comptes supprimés, le travail déjà envoyé, le numéro le plus élevé vu à l’extérieur de l’objet et les fichiers plus récents. Examinez les données plus récentes avant d’accepter de les perdre. Donnez ces renseignements à `reopen`. Avant de laisser les gens revenir, vérifiez [les limites après une récupération](../data.md#after-a-recovery) (en anglais).

[L’exercice 56](../../tools/accept/56.mjs) restaure un babillard et une Boîte aux lettres sur votre propre ordinateur. Il suppose qu’aucun compte n’a été supprimé depuis la sauvegarde et vérifie deux fichiers qui sont encore dans leur bucket. Il ne teste pas `returnTo`.

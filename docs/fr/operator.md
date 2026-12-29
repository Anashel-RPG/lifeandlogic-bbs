# Le guide de l’exploitant

> Traduction du [texte anglais](../operator.md). En cas de différence, l’anglais fait foi.

![Une version va de votre ordinateur au lieu d’essai, puis au BBS en service, et elle peut revenir](pictures/release.png)

Ce guide explique comment mettre un BBS en ligne, s’en occuper et le réparer. Un exploitant est la personne que les BBS des années 1990 appelaient le « sysop ».

## Choisir un lieu

| Lieu | Réglages | Services |
|---|---|---|
| [BBS sur votre ordinateur](README.md#faire-fonctionner-le-bbs-sur-votre-ordinateur) | L’outil d’essai fournit des réglages temporaires. | Le BBS, la salle du courrier et la télémétrie fonctionnent avec un remplaçant pour le courriel, le coffre-fort et le portail. |
| Lieu d’essai en ligne (`next`) | La mise en ligne combine le fichier de lieu avec les réglages d’essai de chaque Worker. | Elle met en ligne le remplaçant, la salle du courrier, la télémétrie et le BBS. Le remplaçant garde les courriels et fournit BoardLink pour un portail configuré. |
| BBS en service (`live`) | Le fichier de lieu fournit le compte et remplace les réglages de la mise en ligne. | La salle du courrier utilise le coffre-fort et Resend. Le BBS utilise la salle du courrier. Le portail et la [télémétrie](#la-télémétrie) sont facultatifs. |

## Mettre un BBS en ligne

Voici la version courte, pour une personne qui connaît Cloudflare. Si ce n’est pas votre cas, [Votre propre BBS étape par étape](cloudflare.md) explique chaque étape et ce que vous devriez voir.

Vous avez besoin d’un compte Cloudflare avec un domaine et d’un compte chez Resend, qui livre les courriels. Chacune de ces entreprises a sa propre liste de prix. Lisez ce qu’elles demandent pour l’utilisation que vous prévoyez.

### 1. Votre lieu

Copiez [l’exemple](../../tools/release/place.example.json) dans un dossier en dehors du dépôt et écrivez-y vos propres valeurs. Ce fichier contient des adresses et des numéros. N’y mettez aucune clé. Remplacez les domaines d’exemple et les numéros de compte et de coffre-fort avant la mise en ligne. [Les vérifications de la mise en ligne](../../tools/release/settings.ts) refusent les valeurs d’exemple pour une vraie mise en ligne. Utilisez des adresses différentes. Celle du BBS en service ne peut pas être un sous-domaine de celle de l’essai.

| Ligne | Ce que c’est |
|---|---|
| `account` | le numéro de votre compte Cloudflare |
| `host` | l’adresse de votre BBS |
| `practice` | l’adresse de votre lieu d’essai, où chaque version va d’abord |
| `mail` | l’expéditeur des courriels. Resend doit connaître ce domaine |
| `vault.store` | le numéro de votre Secrets Store |
| `vault.mail` | le nom de la ligne du coffre-fort qui contient la clé de Resend |
| `vars` | le nom du BBS, qui s’en occupe, la page de contact et si le BBS est ouvert |
| `portal` | le Worker d’un portail dans le même compte (`service`, `entrypoint`), son `name` pour les gens, sa `page` où un membre connecte son agent, son `home` où un agent accepte de nouvelles conditions, et `live`, qui dit si le BBS s’y relie. Un exploitant choisit les dossiers du portail dans Personnaliser ce BBS. L’icône sur le fond a besoin d’un portail configuré et d’un BBS visible qui a un dossier du portail. Un raccourci qui existe déjà prend sa place. |
| `telemetry.live` | Mettez `true` pour inclure le programme de comptage dans le BBS en service. |
| `log` | le dossier où les mises en ligne sont notées, à côté de ce fichier |

Dans `vars`, remplacez un texte ou un nombre existant par un autre de la même sorte. Les valeurs de l’adresse, de la page, de l’expéditeur et du portail viennent de leurs propres champs. Changez les listes et les réglages imbriqués, comme `LIMITS`, dans [les réglages du BBS](../../workers/bbs/wrangler.jsonc) et faites-en un commit.

Un fichier nommé `Life-and-Logic-BBS-User-Guide.pdf` à côté du fichier de lieu remplace le PDF à télécharger. Le PDF par défaut ne nomme aucune adresse de BBS. Le [lecteur](../../workers/bbs/app/guide/reader.ts) dessine ses propres pages et y insère l’adresse que voit le navigateur.

Un fichier nommé `portal-site.png` à côté du fichier de lieu remplace l’icône du site du portail. C’est un PNG de 96 pixels sur 96.

Dans bash ou zsh, indiquez le chemin avec cette commande.

```sh
export BBS_PLACE="<your folder>/place.json"
```

Dans PowerShell, utilisez cette commande.

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

### 2. La clé du service de courriel

Pour une nouvelle installation, remplacez les textes entre guillemets par le nom du coffre-fort, son numéro et le nom de la ligne du coffre-fort. Créez d’abord le coffre-fort. La commande demande la clé séparément. Gardez cette valeur en dehors de la ligne de commande.

```
npx wrangler login
npx wrangler secrets-store store create "<name>" --remote
npx wrangler secrets-store secret create "<number of the store>" --name "<vault.mail>" --scopes workers --remote
```

### 3. Les buckets

Chaque lieu en ligne a besoin de deux buckets. Les copies du BBS en service partent après 30 jours, comme [le guide des données](../data.md) (en anglais) le promet aux membres. Les copies de l’essai partent après un jour.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

Vérifiez dans R2 la durée et la portée de chaque règle. [La mise en ligne](../../tools/release/road.ts) vérifie seulement qu’une règle de suppression est active sur chaque bucket de copies. Une mauvaise durée, ou un préfixe qui ne touche pas les copies, peut passer.

### 4. Les secrets

Chacun est une ligne d’au moins 32 caractères au hasard, sauf les deux listes d’adresses. Faites-en un différent pour chaque nom. Protégez `NAMES_SECRET_1`. Sans lui, la salle du courrier ne peut pas ouvrir les adresses conservées.

| Worker | Secret | Ce que c’est |
|---|---|---|
| `ll-bbs-seal` | `NAMES_SECRET_1` | scelle les adresses courriel |
| `ll-bbs` | `SESSION_SECRET_1` | signe les sessions et les liens |
| `ll-bbs` | `OPERATORS` | les adresses des exploitants, avec des virgules |
| `ll-bbs` | `INVITED` | les adresses qui peuvent s’inscrire pendant que le BBS est fermé, avec des virgules. Vous pouvez l’omettre |

```
npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal
```

Faites de même pour le lieu d’essai, avec les noms `ll-bbs-seal-next` et `ll-bbs-next` et d’autres valeurs. Le remplaçant de l’essai, `ll-bbs-stand-in-next`, a un seul secret, `SEED`.

Vérifiez [quel service se ferme](../../SECURITY.md#service-access) (en anglais) quand vous voyez `SECRET_MISSING`. Demandez la liste des noms du Worker touché. Pour la salle du courrier, utilisez `ll-bbs-seal`.

```
npx wrangler secret list --name ll-bbs
```

Remettez le réglage absent avec sa valeur d’origine. Vérifiez [la version en service](#vérifier-la-version-en-service) et notez toute nouvelle version d’un Worker comme pour [un changement d’exploitant](#ajouter-ou-retirer-un-exploitant).

### 5. La première mise en ligne

Faites un commit de vos fichiers. Construisez d’abord sans mettre en ligne. Mettez ensuite la version en ligne sur le lieu d’essai. Vérifiez-y le résultat avant de mettre le même commit en ligne sur le BBS en service. Utilisez `--first` seulement pour un nouveau lieu dont le journal des mises en ligne est vide.

```sh
node publish.mjs next --dry-run
node publish.mjs next --go --first "a new board"
node publish.mjs live --go --first "a new board"
```

Une simulation peut construire des fichiers qui ne sont pas encore dans un commit et sauter la vérification du commit. Une mise en ligne exige un commit propre. Elle réunit les problèmes de tous les Workers, y compris ceux des réglages, des secrets, des buckets et de l’historique des mises en ligne. Elle peut réutiliser une vérification réussie du même commit avec la même version de Node pendant moins de 12 heures. La mise en ligne sur le BBS en service vérifie le relevé de l’essai pour chaque Worker.

### 6. Ouvrir les portes

Avec les réglages en ligne par défaut, le BBS est fermé. Seules les adresses dans `OPERATORS` ou `INVITED` peuvent s’inscrire. Babillards s’ouvre avec huit icônes. Les six salons de langue se trouvent dans Language Rooms. Soutien est à l’Accueil et s’ouvre aussi à partir du menu Aide. Communauté montre les [BBS que ce membre peut trouver](../areas/conf.md) (en anglais). Connectez-vous avec votre propre adresse et faites le tour.

Pour l’ouvrir à tout le monde, écrivez `"OPENING": "open"` dans les `vars` de votre lieu et refaites la mise en ligne. Une requête au BBS met en file la date d’ouverture et la première annonce. Regardez dans l’Accueil. La fenêtre Nouvelles a ses propres annonces.

Lisez `/terms` et `/privacy` avant l’ouverture. Ces pages décrivent ce code tel qu’il est et les lois de votre pays peuvent en demander davantage.

### Quand un courriel de connexion n’arrive pas

Une confirmation sur la page vous dit que le BBS a reçu une demande. Vérifiez l’adresse, l’attente indiquée sur la page et si l’adresse a le droit de s’inscrire. Une demande répétée pendant une attente ne produit pas forcément un courriel.

| Ce que vous trouvez | Que faire |
|---|---|
| La salle du courrier ne peut pas faire l’empreinte d’une adresse. | Vérifiez ses [bindings obligatoires](../../SECURITY.md#service-access). Rétablissez le service et demandez un nouveau lien. |
| Le journal dit `UNEXPECTED` avec `ask-link`. | Vérifiez la recherche d’adresse et le service des membres. Si le membre n’a aucune demande enregistrée, redemandez après l’attente. |
| Le journal dit `COUNT_REACHED` avec `links-of-one`. | Utilisez un lien valide déjà envoyé, ou demandez-en un quand la limite quotidienne le permet. |
| Le journal dit `VENDOR_REFUSED`. | Vérifiez le journal du courriel de la salle du courrier, l’accès au coffre-fort, le domaine d’envoi et le quota du fournisseur. Après une panne temporaire, le courriel reste en attente d’un autre essai. |
| Le journal dit `OWED_REFUSED`. | Le refus met fin à cette livraison. Corrigez la cause et demandez un nouveau lien. |

Donnez à `LIMITS.letters` un nombre entier de 1 à 100 000, dans les limites de votre forfait de courriel. Les nouveaux venus peuvent utiliser les trois quarts du budget quotidien, arrondis vers le bas, avec un minimum d’un courriel. Chaque adresse a une limite séparée de 20 liens par jour. Les dix premiers liens de chaque exploitant utilisent un budget séparé, à l’intérieur de cette limite. Prévoyez aussi ces liens et les alertes, qui vont directement de la salle du courrier à chaque exploitant.

## Chaque jour

![La Console de l’exploitant, avec les signalements au milieu et les réglages en dessous](pictures/screen-console.png)

Choisissez **Services → Console de l’exploitant** pour trouver les signalements, les membres, les avis, les réglages et le journal.

| Vous voulez | Où |
|---|---|
| Répondre à un signalement | Signalements à décider. Choisissez une décision et écrivez son motif. Le membre qui a fait le signalement reçoit la réponse |
| Retirer, replier ou montrer de nouveau un élément | dans son signalement |
| Suspendre un membre, pour quelques jours ou jusqu’à votre décision | Membres, ou le signalement. Ce membre peut encore copier et supprimer son compte |
| Exclure une adresse | Membres, ou le signalement. Le compte se ferme et la même adresse ne peut plus s’inscrire |
| Lever l’exclusion d’une adresse | Membres. Quand le compte a pris fin, tapez l’adresse |
| Dire quelque chose à tout le monde | Avis à tous. L’avis s’affiche sur chaque page ouverte |
| Arrêter les inscriptions pendant un temps | le réglage « De nouvelles personnes peuvent s’inscrire ». Une personne qui a un lien et pas encore de pseudonyme attend aussi. Les adresses de `OPERATORS` et de `INVITED` s’inscrivent encore |
| Lire les premiers messages des nouveaux membres avant les autres | le réglage « Les premiers messages d’un nouveau membre attendent une approbation » |
| Voir qui a décidé quoi | le Journal |

Chaque décision demande un motif et s’écrit dans le journal. Il en va de même pour chaque ouverture d’un élément signalé, qu’il s’agisse d’un message privé, d’un message de babillard ou d’une ligne de clavardage. La console n’offre aucune commande pour modifier le journal. Ne mettez aucun nom dans les motifs, parce que les personnes concernées les lisent. Le journal remplace les noms qu’il reconnaît par des numéros de membre et masque les adresses courriel.

### Les comptes et l’accès

Un exploitant peut fermer un signalement qui le vise et le journal montre qui a décidé. Quand il y a deux exploitants, laissez l’autre en juger.

Un exploitant ne peut pas suspendre ou exclure un autre exploitant, ni supprimer son compte. Retirez d’abord l’adresse de `OPERATORS`.

Un fichier est retiré avec tout le message qui le contient, y compris son texte et ses autres fichiers. Le texte d’un message retiré part après 30 jours et vous ne pouvez plus le montrer ensuite. Une ligne de clavardage quitte son salon 30 jours après avoir été écrite. Vous pouvez encore fermer un signalement sur un texte qui est parti.

Une exclusion vise une seule adresse. La même personne peut revenir avec une autre adresse, ou avec une étiquette dans la même, comme `name+tag@example.com`. Dans ce cas, faites attendre les premiers messages des nouveaux membres ou arrêtez les inscriptions pendant un temps.

Un membre suspendu peut supprimer son compte, puis s’inscrire de nouveau avec la même adresse. Pour tenir cette adresse à l’écart, excluez-la pendant que le compte existe encore. Une suspension ne prend jamais la place d’une exclusion.

Quand vous supprimez le compte d’un membre suspendu, votre motif lui parvient dans le dernier courriel. Quand un compte prend fin, le nom du membre quitte tous les motifs du journal et des signalements et « Ancien membre » prend sa place.

Un babillard qui devient privé retire l’accès aux visiteurs. Un exploitant peut le redonner une fois que le babillard est ouvert. Tout membre qui peut lire un message en entier peut ouvrir ses fichiers. Un visiteur et un membre suspendu lisent seulement le texte.

Une personne exclue peut vous demander une copie de son compte ou sa suppression. Levez l’exclusion du compte, puis suspendez-le avec votre motif. Le membre peut se connecter et copier ou supprimer le compte pendant que l’écriture reste fermée. Excluez de nouveau l’adresse quand il a sa copie, si elle doit rester à l’écart. Vous pouvez aussi supprimer le compte vous-même quand la personne le demande et l’empreinte de l’adresse reste.

Pendant que le seul responsable d’un babillard privé est suspendu ou exclu, personne ne gère ce babillard et vous ne le pouvez pas non plus. Une fois son compte supprimé, la console marque le babillard « aucun responsable » dans « Messages à approuver ». Vous pouvez alors le lire et donner ce rôle à quelqu’un.

### Les signalements et les réponses

Trois signalements par trois membres inscrits depuis plus d’une semaine suffisent pour replier automatiquement un message, une ligne de clavardage ou un fichier d’un babillard. L’élément reste replié jusqu’à votre décision. Un message privé et un profil ne se replient jamais.

Une réponse garde le titre du message et les mots qu’elle cite. Après le retrait ou la mise sous scellé d’un message, lisez les réponses placées dessous, signalez chacune de celles qui répètent ce qui devait partir et décidez-en de la même façon.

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
| L’exploitant suspend le compte d’une personne qui semble avoir moins de 16 ans, vérifie la situation et supprime le compte si c’est le cas. | Suspendez le compte dans Membres dès que vous l’apprenez et interrogez la personne. Supprimez le compte si elle a moins de 16 ans et levez la suspension si elle a 16 ans ou plus |
| Elle vous répond par écrit dans les 30 jours. | Lisez ce qui arrive par votre page de contact au moins chaque semaine. Répondez par écrit à chaque demande sur des renseignements personnels, dans les 30 jours qui suivent son arrivée |
| Nous gardons votre avis et le numéro de membre de cette personne pendant six mois. | Gardez dans vos propres dossiers chaque avis de droit d’auteur et le numéro du membre qui a publié. Effacez les deux après six mois, ou après un an quand la personne va devant le tribunal et vous le dit |
| Nous annonçons un changement sur le babillard au moins 30 jours avant qu’il s’applique. | Écrivez une annonce dans Nouvelles qui donne le changement des conditions et sa date. Mettez les nouvelles conditions en ligne à cette date, au plus tôt 30 jours après l’annonce |
| Vous pouvez aussi nous demander une copie de votre compte ou sa suppression. | Levez l’exclusion du compte de la personne qui vous écrit, puis suspendez-le avec votre motif. Elle se connecte et prend sa copie. Supprimez le compte quand elle le demande |

## Partager un lien

Chaque adresse ouvre sa fenêtre. Un visiteur qui a besoin d’un compte se connecte d’abord et la fenêtre s’ouvre ensuite.

| Adresse | Ce qui s’ouvre |
|---|---|
| `/news`, `/news/4` | les annonces, et l’annonce 4 |
| `/board` | Babillards |
| `/board/introduce-yourself`, `/board/introduce-yourself/12` | un babillard, et son message 12. Les noms sont dans [la liste des noms de babillards](../../workers/bbs/src/words/links.ts) |
| `/user-guide`, `/user-guide/7` | le Guide d’utilisation, et sa page 7 |
| `/bbs/the-night-pier` | le BBS nommé « The Night Pier » |
| `/community`, `/chat`, `/calendar`, `/files`, `/directory`, `/search`, `/mail`, `/settings` | la fenêtre de ce nom |

Un babillard que vous créez plus tard se trouve à `/c/` suivi de son numéro.

## Ajouter ou retirer un exploitant

Changez le secret `OPERATORS`. Un nouvel exploitant se connecte de nouveau pour recevoir la console. La [vérification des exploitants](../../workers/bbs/src/ops/gate.ts) contrôle à chaque requête la liste actuelle des adresses et le droit inscrit dans `Access`. Une personne qui n’est plus dans la liste perd la console à sa requête suivante. Gardez au moins une adresse dans la liste. Une liste vide ferme les [portes d’entrée enregistrées](../../SECURITY.md#service-access).

```
npx wrangler secret put OPERATORS --name ll-bbs
node publish.mjs live --note "a new operator" --only bbs --go
```

La deuxième commande écrit la nouvelle version dans le journal des mises en ligne. Sans elle, la mise en ligne suivante s’arrête, parce qu’elle trouve une version qu’elle ne connaît pas.

## Mettre en ligne un changement

Faites-en un commit, puis mettez-le en ligne sur `next` et sur `live`.

```
node publish.mjs next --go
node publish.mjs live --go
```

Pour un Worker en service qui a déjà une mise en ligne et dont la classe de retour est autre que A, ajoutez une ligne comme celle-ci au message du commit. Expliquez ce qui reste après un retour.

```
Stays: the new column of the reports, which the version before does not read
```

La mise en ligne vérifie chaque Worker après l’avoir envoyé. Le lieu d’essai répète un retour, puis revient à la nouvelle version, quand il existe un commit antérieur réussi et que la classe le permet. Il saute les classes C et D.

### Vérifier la version en service

Lisez le journal du lieu touché. Comparez la version et le commit de chaque Worker avec la version qui y est en service.

```sh
node publish.mjs next --log
node publish.mjs live --log
```

Pour le BBS, `GET /health` renvoie `name`, `version` et `tag`. Une mise en ligne prend les 12 premiers caractères du commit comme étiquette. Des métadonnées absentes peuvent laisser l’étiquette vide. L’ajout de `?commit` ne change rien. Cette adresse fonctionne à partir de tous les pays et a besoin des [réglages du BBS](../../SECURITY.md#service-access).

Une vérification qui échoue peut déclencher un retour de ce Worker. Les classes C et D et un verdict incertain empêchent le retour automatique. Un résultat `returned` confirme un retour. Avec `stopped`, vérifiez chaque Worker avant de réessayer. Les Workers précédents servent peut-être déjà la nouvelle version. Un retour de groupe saute le remplaçant. Il laisse une nouvelle salle du courrier ou une nouvelle télémétrie sur sa première version si elle a un seul commit enregistré. Le BBS reste une cible du retour.

Vérifiez [les temps d’attente des objets](../architecture.md#request-path) (en anglais) avant de changer `PATIENCE`. Sa valeur en ligne est 1.

## La télémétrie

La page [Télémétrie](telemetry.md) explique les trois pages de la fenêtre, le sens de chaque chiffre et la façon de s’en servir. Cette partie traite des réglages et des défauts.

Ouvrez **Console de l’exploitant → Télémétrie** pour voir les requêtes, les objets et les fichiers. Le lieu d’essai comprend le programme de comptage. Pour l’inclure aussi dans le BBS en service, où il part avant le BBS lui-même, ajoutez ce champ au fichier de lieu.

```
"telemetry": { "live": true }
```

Le programme de comptage n’a besoin ni d’un secret ni d’une adresse publique. Mettez l’option à `false` et refaites la mise en ligne pour le retirer. Un retour rétablit les bindings de la version choisie du BBS. Une version plus ancienne peut cacher la fenêtre pendant que le programme compte encore. Une nouvelle mise en ligne règle les deux ensemble.

| Ce que vous voyez | Ce qu’il faut vérifier |
|---|---|
| Aucun bouton Télémétrie | Vérifiez l’accès de l’exploitant et si le BBS indique un binding de télémétrie. Sans l’option, elle est désactivée sur le BBS en service seulement. |
| Des colonnes vides | Vérifiez quand le comptage a commencé. Les périodes précédentes n’ont aucune mesure. Une exécution manquée ou une somme perdue après plusieurs essais peut aussi laisser un trou. Cherchez `STORE_FAILED` sur `Counts` avant de tirer des conclusions sur la disponibilité. |
| De vieux totaux pour les objets ou les fichiers | Vérifiez le dernier [décompte de la nuit](../architecture.md#what-is-counted) terminé. Le veilleur retient sa place entre les pages et transmet une nuit entière d’un seul coup. |
| Aucun balayage récent | Une entrée `job: sweep` additionne les tranches d’une minute à partir du début de la minute d’il y a une heure. Elle prévoit une autre heure seulement tant qu’il reste des lignes pour les portes d’entrée, les objets, les nuits ou les versions. |

## Revenir à la version d’avant

```
node publish.mjs live --back
node publish.mjs live --back --go --why "<the reason>"
```

La première commande montre le retour à l’avance. Vérifiez la version visée, puis donnez un motif dans la deuxième commande. Un retour change la version en service et laisse en place les lignes et les fichiers conservés.

## Quand quelque chose ne va pas

Le BBS alerte les exploitants quand une nouvelle sorte de problème apparaît. La première fenêtre de la console montre ce qui est encore ouvert. Après cinq appels pour des signalements dans la dernière heure, un signalement ordinaire attend. Chaque appel peut joindre plusieurs exploitants. Un dossier sous scellé passe sans attendre et compte dans ce nombre.

| Ce que dit le courriel (en anglais) | Que faire |
|---|---|
| Certaines requêtes sont restées sans réponse | Lisez le journal du Worker à ce moment. Si le problème a commencé avec une mise en ligne, revenez à la version d’avant |
| Un travail attend depuis plus d’une heure | Cherchez `OWED_LATE` et `JOB_FAILED` dans le journal. Le travail est conservé et repris |
| La copie de la nuit a échoué | Regardez le bucket des copies. La copie est reprise chaque heure |
| Un objet est trop gros pour la copie de la nuit | Il n’a pas de nouvelle copie et la dernière expire selon la [règle du bucket](#3-les-buckets). Si c’est un babillard, ouvrez-en un deuxième pour la suite. Lisez [Capacité](../capacity.md) (en anglais). La copie est reprise chaque nuit et l’objet peut suspendre ses réponses pendant 20 secondes au plus durant une grosse copie |
| Aucune copie n’est assez récente | Regardez le bucket et le journal du Worker |
| Un même endroit a demandé des liens de connexion jusqu’à sa limite | Rien, sauf si cela dure. Regardez les signalements et les nouveaux comptes du jour |
| Les courriels d’aujourd’hui sont épuisés | Augmentez `LIMITS.letters` quand votre forfait chez Resend le permet, ou attendez demain. Vérifiez la [réserve séparée des exploitants](#quand-un-courriel-de-connexion-narrive-pas) |

Une fois par semaine, cherchez `CEILING_NEAR` dans le journal du Worker. Ce mot dit qu’un objet a atteint la moitié d’un plafond et la page [Capacité](../capacity.md) explique que faire.

## Les copies

[Les objets qui ont la couche de copie](../../workers/bbs/src/kept.ts) demandent une copie de nuit quand ils changent et la renouvellent après 14 jours. Access, Watch, Tries et PrintIndex n’ont pas cette couche. Les copies des membres laissent de côté les sessions, les liens de connexion et l’état du portail. Vérifiez les [règles des buckets](#3-les-buckets) avant de compter sur une copie plus ancienne.

Aucune commande ne sert ici à restaurer un BBS en service. Préparez une procédure et répétez-la dans le lieu d’essai avant de compter sur une récupération. Les [méthodes de copie](../../hub-core/object/copy.ts) travaillent sur un seul objet à la fois.

1. Trouvez la classe, le nom de l’objet et le moment. Vérifiez la liste des copies et quels fichiers d’origine restent dans `FILES`. Utilisez `loadCopy` pour une copie enregistrée ou `returnTo` pour un moment des 30 derniers jours.
2. Gardez l’objet fermé. Lisez `copyState` et attendez la fin du chargement et des changements aux tables.
3. Tenez compte des suppressions faites depuis, du travail déjà envoyé, du numéro le plus élevé vu en dehors de l’objet et de tout fichier plus récent. Examinez les entrées plus récentes avant de les accepter. Fournissez ces renseignements à `reopen`. Vérifiez les [limites après une récupération](../data.md#after-a-recovery) (en anglais) avant de rétablir l’accès.

[L’exercice 56](../../tools/accept/56.mjs) utilise un outil d’essai local pour restaurer un babillard et une Boîte aux lettres. Il donne une liste de suppressions vide et vérifie deux fichiers qui sont encore dans leur bucket. Il ne teste pas un retour à un moment précis.

Les copies de nuit contiennent les fiches des fichiers. Les octets d’origine restent dans `FILES`.

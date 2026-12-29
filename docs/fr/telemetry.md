# Télémétrie

> Traduction du [texte anglais](../telemetry.md). Si les deux textes diffèrent, suivez le texte anglais.

La fenêtre Télémétrie dit aux exploitants si leur BBS fonctionne bien. Elle montre combien de requêtes le BBS reçoit, combien échouent, combien de temps prennent les réponses et combien d’espace les fichiers occupent. Elle n’affiche que des totaux. Elle ne peut donc pas vous dire qui est venu ni ce que les gens ont écrit.

**Sur cette page :** [Ouvrir la télémétrie](#ouvrir-la-télémétrie) · [La page Requêtes](#la-page-requêtes) · [La page Objets](#la-page-objets) · [La page Fichiers](#la-page-fichiers) · [Une vérification de cinq minutes par semaine](#une-vérification-de-cinq-minutes-par-semaine) · [Comment les requêtes sont comptées](#comment-les-requêtes-sont-comptées) · [Qui peut voir les chiffres](#qui-peut-voir-les-chiffres) · [Le décompte de la nuit](#le-décompte-de-la-nuit) · [Combien de temps les chiffres sont conservés](#combien-de-temps-les-chiffres-sont-conservés) · [Quand un chiffre semble faux](#quand-un-chiffre-semble-faux) · [Activer ou désactiver la télémétrie](#activer-ou-désactiver-la-télémétrie)

## Ouvrir la télémétrie

Connectez-vous comme exploitant, puis choisissez **Services → Console de l’exploitant → Télémétrie**. La fenêtre a trois pages : **Requêtes**, **Objets** et **Fichiers**.

Vous pouvez l’essayer sur le [BBS d’essai](README.md#lire-une-discussion) de votre propre ordinateur. Connectez-vous avec l’adresse `operator@example.test`. Le graphique sera presque vide, parce que le décompte commence quand vous démarrez le BBS.

![La Console de l’exploitant, avec son bouton Télémétrie](pictures/screen-console.png)

## La page Requêtes

Une requête est une question qu’un navigateur pose au BBS. L’ouverture d’une fenêtre en envoie généralement plusieurs.

![La page Requêtes, avec cinq notes numérotées qui l’expliquent](pictures/telemetry-window.png)

**Les quatre grands chiffres** résument la période que vous avez choisie.

| Chiffre | Ce qu’il veut dire | Comment le lire |
|---|---|---|
| Requêtes | Le nombre de requêtes que le BBS a reçues | Comparez-le avec celui de la même heure un autre jour |
| Erreurs | Le nombre de requêtes qui ont échoué à cause d’un défaut du BBS | Il devrait être à zéro, ou presque. Un visiteur qui ferme la page trop tôt ne compte pas comme une erreur |
| Temps typique | La moitié des réponses ont été plus rapides que ce temps | C’est ce que vivent la plupart des gens. À moins de 100 ms, la réponse semble immédiate |
| Où commence le dixième le plus lent | Une réponse sur dix a pris plus de temps que cela | C’est ce que vivent les visiteurs les moins chanceux. Ce chiffre monte souvent avant le temps typique |

Une milliseconde (ms) est un millième de seconde. Les temps sont des estimations et peuvent s’écarter de la réalité de plusieurs pour cent.

**Le graphique** a une colonne pour chaque minute, chaque quart d’heure ou chaque jour. La dernière colonne paraît courte parce qu’elle est encore en train de se remplir. Une ligne verticale en tirets marque une nouvelle version du BBS. Si les erreurs commencent à cette ligne, examinez d’abord cette version.

**Le tableau** donne la liste des sortes de requêtes, les plus fréquentes d’abord. Il utilise les noms du code. `GET` veut généralement dire qu’une fenêtre a demandé quelque chose à afficher, et `POST` qu’une personne a fait une action. Par exemple, `POST /api/drafts/:id/send` est le bouton Envoyer. Le `:id` prend la place d’un numéro de message, que la télémétrie ne note pas.

## La page Objets

Le BBS garde ses données dans de petites bases de données appelées Durable Objects. Il y en a une pour chaque membre, chaque babillard et chaque salon, comme l’explique [Comment fonctionne le BBS](how-it-works.md#où-les-données-sont-conservées). Cette page montre la quantité de travail que fait chaque sorte.

![La page Objets, avec une ligne pour chaque sorte de Durable Object](pictures/screen-telemetry-objects.png)

| Colonne | Ce qu’elle veut dire |
|---|---|
| Combien | Le nombre de bases de données de cette sorte. Pour `Person`, il est proche de votre nombre de membres |
| Lignes gardées | Le nombre total de lignes conservées dans ces bases de données |
| Appels | Le nombre de fois où le BBS leur a demandé quelque chose pendant la période |
| Lignes lues | Le nombre de lignes qu’elles ont parcourues pour répondre |
| Lignes écrites | Le nombre de lignes qu’elles ont ajoutées ou modifiées |

Pour savoir si votre BBS ralentit, divisez les lignes lues par les appels. Si le résultat monte de semaine en semaine alors que vos membres font les mêmes choses, une des requêtes demande de plus en plus de travail. [L’étude de capacité](../capacity.md) (en anglais) montre ce qui est normal pour chacune. Cloudflare facture aussi les lignes qui dépassent la quantité comprise dans le mois, et ces colonnes expliquent donc une partie de votre facture.

Les deux premières colonnes viennent des sauvegardes de la nuit et changent donc une fois par jour. Un tiret veut dire que cette sorte n’est pas comptée la nuit.

## La page Fichiers

![La page Fichiers, avec l’espace occupé par les fichiers des membres et par les sauvegardes de la nuit](pictures/screen-telemetry-files.png)

Cette page montre combien d’espace occupent vos fichiers. Les **Fichiers des membres** comprennent leurs photos, leurs sons et leurs documents. Les **Copies de la nuit** sont les sauvegardes. Les tableaux sous les graphiques indiquent à quoi servent les fichiers, de quel type ils sont et quelles données les sauvegardes contiennent. La page est mise à jour une fois par nuit.

Une augmentation lente et régulière est normale. Un saut soudain veut généralement dire qu’une personne a envoyé beaucoup de fichiers. Chaque membre peut conserver jusqu’à 100 Mo.

*Les chiffres dans les images de cette page sont inventés.*

## Une vérification de cinq minutes par semaine

Faites-la une fois par semaine et après chaque nouvelle version.

1. Ouvrez **Requêtes** et choisissez **Jour**. Y a-t-il des erreurs ?
2. Regardez **Où commence le dixième le plus lent**. Le chiffre est-il proche de celui de la semaine dernière ?
3. Si l’un des deux semble anormal, descendez dans le tableau et trouvez la requête qui a les erreurs ou le temps long. Son nom vous dit de quelle partie du BBS elle vient, et [les guides par secteur](../areas/README.md) (en anglais) vous disent quel fichier ouvrir.
4. Vérifiez si le problème a commencé à une ligne en tirets. Si oui, lisez [Revenir à la version précédente](operator.md#revenir-à-la-version-précédente).
5. Ouvrez **Fichiers**. Si les fichiers continuent d’augmenter à ce rythme, les trois prochains mois respecteront-ils votre budget ?

## Comment les requêtes sont comptées

![Quatre étapes : le BBS répond, Cloudflare transmet la requête, la plupart des détails sont écartés et les totaux sont additionnés](pictures/telemetry-path.png)

Le BBS répond d’abord au visiteur. Cloudflare transmet ensuite une trace de la requête terminée à un programme séparé, `ll-bbs-telemetry`. Cloudflare appelle ce genre de programme un Tail Worker. Le visiteur ne l’attend jamais. S’il s’arrête, le BBS continue de fonctionner.

L’image suivante montre le même parcours avec tous les programmes qui y participent. Le temps s’écoule de haut en bas.

![Neuf étapes, du clic du visiteur jusqu’au moment où la requête s’ajoute aux totaux](pictures/sequence-visit.png)

La télémétrie garde seulement quelques détails de chaque requête : sa sorte, si elle a échoué, le temps qu’elle a pris et la version du BBS qui y a répondu. La sorte vient d’une liste fixe. Rien de ce que tape un visiteur ne peut donc se retrouver dans les chiffres. Pour un Durable Object, elle garde sa sorte, l’appel, et les lignes lues et écrites.

Elle additionne ensuite un lot de requêtes et donne un numéro à ce lot. Si un lot ne peut pas être enregistré, la télémétrie essaie de nouveau, jusqu’à trois fois en tout. Le numéro indique si un lot a déjà été enregistré, ce qui évite de le compter deux fois.

## Qui peut voir les chiffres

Seuls les exploitants peuvent les voir. Le BBS vérifie que la personne est un exploitant, et la télémétrie vérifie que la question vient bien du BBS.

![Neuf étapes : l’exploitant ouvre la fenêtre, les deux vérifications se font et les chiffres reviennent](pictures/sequence-open.png)

Tant que la fenêtre est visible, les pages Requêtes et Objets se mettent à jour environ une fois par minute. Appuyez sur **Actualiser** pour les mettre à jour immédiatement.

## Le décompte de la nuit

Mesurer tous les fichiers prend trop de temps pour le faire pendant que vous attendez. Le BBS s’en charge donc une fois par nuit. Après les sauvegardes, un Durable Object nommé `Watch` parcourt les fichiers et les sauvegardes, puis envoie les totaux à la télémétrie.

![Huit étapes : Watch parcourt les sauvegardes et les fichiers, puis envoie les totaux](pictures/sequence-night.png)

C’est pourquoi la page Fichiers et les deux premières colonnes de la page Objets sont vides le premier jour d’un nouveau BBS.

## Combien de temps les chiffres sont conservés

![Heure, Jour et 90 jours, avec la durée que représente une colonne et le temps pendant lequel elle est conservée](pictures/telemetry-kept.png)

Les trois vues sont conservées séparément. Les chiffres d’une minute sont supprimés après deux heures, ceux d’un quart d’heure après deux jours et ceux d’un jour après 90 jours. Les totaux de la nuit sont conservés pendant 90 jours. La marque d’une version est conservée pendant 180 jours après la dernière requête à laquelle cette version a répondu. Dans la vue **90 jours**, une journée commence à minuit, heure de Montréal.

La [liste des données que conserve la télémétrie](../../workers/telemetry/stores.txt) (en anglais) décrit chaque table, qui la lit et combien de temps elle est gardée.

## Quand un chiffre semble faux

| Ce que vous voyez | Ce que cela veut dire | Que faire |
|---|---|---|
| Il n’y a pas de bouton Télémétrie | La télémétrie est désactivée sur ce BBS, ou votre compte n’est pas celui d’un exploitant | Lisez [Activer ou désactiver la télémétrie](#activer-ou-désactiver-la-télémétrie) et [Ajouter ou retirer un exploitant](operator.md#ajouter-ou-retirer-un-exploitant) |
| Une partie du graphique est rayée | Rien n’a été compté à ce moment-là, généralement parce que le décompte n’avait pas encore commencé | Rien. La partie rayée sort du graphique avec le temps |
| Un total est plus bas que prévu | Quelques lots ont été perdus. Le total est trop bas et le graphique ne montre aucun trou | Cherchez `STORE_FAILED` sur `Counts` dans le journal de `ll-bbs-telemetry` |
| Une ligne s’appelle **Inconnue** (`other` dans le code) | La requête n’est pas dans la liste fixe | Rien, s’il y en a peu |
| Il y a peu de requêtes alors que beaucoup de gens sont en ligne | Un Bureau ouvert garde une seule connexion, qui est comptée quand elle se ferme | Rien |
| Les chiffres de Fichiers ou d’Objets sont anciens | Le dernier décompte de la nuit n’est pas terminé | Regardez de nouveau le lendemain, puis lisez [comment fonctionne le décompte de la nuit](../architecture.md#what-is-counted) (en anglais) |

Un graphique sans erreurs veut dire que les requêtes qui se sont rendues au BBS ont réussi. Si quelqu’un n’a pas réussi à joindre le BBS, il n’y a rien à compter. Pour vérifier que les gens peuvent le joindre, ouvrez-le à partir d’un autre réseau, ou ouvrez `/health` comme l’explique [Vérifier la version en service](operator.md#vérifier-la-version-en-service).

## Activer ou désactiver la télémétrie

Le BBS d’essai a toujours la télémétrie. Pour votre BBS en service, ajoutez cette ligne à `place.json` et mettez une nouvelle version en ligne.

```
"telemetry": { "live": true }
```

Pour arrêter le décompte, mettez `false` à la place et mettez une nouvelle version en ligne. La télémétrie a besoin du forfait Workers Paid de Cloudflare. Elle n’a pas d’adresse publique, et seul votre BBS peut lui demander les chiffres.

---

À lire ensuite : [le guide de l’exploitant](operator.md) · [comment fonctionne le BBS](how-it-works.md) · [glossaire](glossary.md) · [index de la documentation](contents.md)

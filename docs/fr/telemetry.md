# Télémétrie

> Traduction du [texte anglais](../telemetry.md). En cas de différence, l’anglais fait foi.

La télémétrie répond à trois questions que se pose la personne qui s’occupe d’un BBS. Les gens arrivent-ils à s’en servir ? Est-il rapide ? Qu’est-ce qui se remplit ? Elle répond par des totaux. Elle ne peut pas vous dire qui est venu ni ce que les gens ont écrit.

**Sur cette page :** [Ouvrir la télémétrie](#ouvrir-la-télémétrie) · [La page Requêtes](#la-page-requêtes) · [La page Objets](#la-page-objets) · [La page Fichiers](#la-page-fichiers) · [Une vérification de cinq minutes](#une-vérification-de-cinq-minutes) · [Comment une visite devient un chiffre](#comment-une-visite-devient-un-chiffre) · [Qui peut voir les chiffres](#qui-peut-voir-les-chiffres) · [Le décompte de la nuit](#le-décompte-de-la-nuit) · [Ce qui est conservé et pendant combien de temps](#ce-qui-est-conservé-et-pendant-combien-de-temps) · [Quand un chiffre semble faux](#quand-un-chiffre-semble-faux) · [Activer ou désactiver la télémétrie](#activer-ou-désactiver-la-télémétrie)

## Ouvrir la télémétrie

Connectez-vous comme exploitant, puis choisissez **Services → Console de l’exploitant → Télémétrie**. La fenêtre a trois pages : **Requêtes**, **Objets** et **Fichiers**. Vous pouvez l’essayer sur le [BBS d’essai](README.md#lire-une-discussion) de votre propre ordinateur avec l’adresse `operator@example.test`. Le graphique y sera presque vide, parce que le comptage a commencé quand vous avez démarré le BBS.

![La Console de l’exploitant, avec son bouton Télémétrie](pictures/screen-console.png)

## La page Requêtes

Une requête est une question qu’un navigateur pose au BBS. L’ouverture d’une fenêtre en envoie quelques-unes.

![La page Requêtes, avec cinq notes numérotées](pictures/telemetry-window.png)

**Les quatre grands chiffres** résument la période.

| Chiffre | Ce qu’il veut dire | Comment le lire |
|---|---|---|
| Requêtes | Le nombre de questions que le BBS a reçues | Comparez-le avec celui de la même heure un autre jour |
| Erreurs | Le nombre de requêtes qui se sont terminées par une erreur du BBS lui-même | Zéro est normal. Un visiteur qui ferme la page avant la fin ne compte pas comme une erreur |
| Temps typique | La moitié des réponses ont pris moins de temps que ce chiffre | C’est l’expérience de tous les jours. À moins de 100 ms, la réponse semble immédiate |
| Où commence le dixième le plus lent | Une réponse sur dix a pris plus de temps que ce chiffre | C’est l’expérience d’une personne malchanceuse. Ce chiffre est le premier à bouger quand un problème commence |

Une milliseconde (ms) est un millième de seconde. Les temps sont des estimations tirées de tranches étroites. Un chiffre peut donc s’écarter de la réalité de plusieurs pour cent.

**Le graphique** a une colonne pour chaque minute, chaque quart d’heure ou chaque jour. La dernière colonne se remplit encore et c’est pourquoi elle paraît courte. Une ligne verticale en tirets marque une nouvelle version du BBS. Si les erreurs commencent à cette ligne, soupçonnez d’abord la nouvelle version.

**Le tableau** a une ligne pour chaque porte d’entrée du BBS, les plus actives d’abord. Les noms sont ceux du code. `GET` veut dire qu’une page a demandé quelque chose et `POST` qu’une personne a fait quelque chose. Par exemple, `POST /api/drafts/:id/send` est le bouton Envoyer. Le `:id` remplace n’importe quel numéro. La télémétrie ne sait jamais lequel.

## La page Objets

Les objets sont les classeurs du BBS. La page [Comment fonctionne le BBS](how-it-works.md#où-se-trouvent-les-données) vous les présente.

![La page Objets, avec une ligne pour chaque classe](pictures/screen-telemetry-objects.png)

| Colonne | Ce qu’elle veut dire |
|---|---|
| Combien | Le nombre de classeurs de cette sorte. Celui de `Person` est proche du nombre de vos membres |
| Lignes gardées | Le nombre de lignes rangées dans l’ensemble de ces classeurs |
| Appels | Le nombre de fois où l’on a demandé quelque chose à un commis pendant la période |
| Lignes lues | Le nombre de lignes que les commis ont regardées pour répondre |
| Lignes écrites | Le nombre de lignes qu’ils ont ajoutées ou modifiées |

Divisez les lignes lues par les appels. Si le résultat monte de semaine en semaine alors que vos membres font les mêmes choses, une des questions devient plus lourde et il est temps de consulter la page [Capacité](../capacity.md) (en anglais). Cloudflare facture aussi les lignes qui dépassent la quantité comprise chaque mois. Ces colonnes expliquent donc une partie de la facture.

Les deux premières colonnes viennent des copies de nuit et changent donc une fois par jour. Un tiret veut dire que le BBS n’a pas de décompte de la nuit pour cette sorte de classeur.

## La page Fichiers

![La page Fichiers, avec le poids des fichiers et des copies de nuit](pictures/screen-telemetry-files.png)

Cette page pèse les deux réserves. Les **Fichiers des membres** sont les photos, les sons et les documents. Les **Copies de la nuit** sont les copies de sécurité. Les tableaux sous les graphiques indiquent à quoi servent les fichiers, de quel type ils sont et ce que les copies reproduisent. La page change une fois par nuit.

Une montée lente et régulière est bon signe. Un saut soudain veut dire, le plus souvent, qu’une seule personne a envoyé beaucoup de fichiers. Chaque membre a une limite de 100 Mo.

*Les chiffres dans les images de cette page sont inventés.*

## Une vérification de cinq minutes

Faites-la une fois par semaine et après chaque nouvelle version.

1. Ouvrez **Requêtes** et choisissez **Jour**. Les erreurs sont-elles à zéro, ou presque ?
2. Regardez **Où commence le dixième le plus lent**. Le chiffre est-il proche de celui de la semaine dernière ?
3. Si l’un des deux semble anormal, descendez dans le tableau et trouvez la ligne qui a les erreurs ou le temps long. Son nom vous indique le secteur. [L’index des secteurs](../areas/README.md) (en anglais) dit quel fichier ouvrir.
4. Vérifiez si le problème a commencé à une ligne en tirets. Si c’est le cas, lisez [Revenir à la version d’avant](operator.md#revenir-à-la-version-davant).
5. Ouvrez **Fichiers**. Au même rythme, les trois prochains mois respecteraient-ils encore votre budget ?

## Comment une visite devient un chiffre

![Quatre étapes : le BBS répond, une fiche est transmise, le plus gros est jeté, les sommes sont ajoutées](pictures/telemetry-path.png)

Le comptage se fait une fois la réponse partie. Cloudflare remet chaque visite terminée à un programme séparé, `ll-bbs-telemetry`, d’un type appelé Tail Worker. C’est le programme de comptage. Le visiteur ne l’attend jamais et, si ce programme s’arrête, le BBS continue sans lui.

Voici le même parcours avec tous ceux qui y participent. Le temps s’écoule de haut en bas.

![Un échange en neuf étapes, du clic du visiteur au carnet du programme de comptage](pictures/sequence-visit.png)

Le programme de comptage lit quelques éléments et laisse tomber le reste. Pour une requête, il prend l’étiquette de la porte d’entrée, la réussite ou l’échec, et la durée. L’étiquette vient d’une liste fixe. Une adresse tapée par un visiteur ne peut donc jamais devenir une étiquette. Pour un classeur, il prend la sorte, l’appel, les lignes lues et les lignes écrites. Il note aussi quelle version du BBS a répondu.

Il additionne ensuite un lot de visites en une seule somme et donne un numéro à cette somme. Si la somme ne peut pas être rangée, il essaie de nouveau, trois fois en tout. Grâce au numéro, le carnet des totaux reconnaît une somme qu’il a déjà. Un essai répété ne compte donc pas deux fois.

## Qui peut voir les chiffres

Seul un exploitant voit les chiffres et cette vérification se fait à deux endroits. La réception vérifie la personne. Le programme de comptage vérifie que l’appel vient bien du BBS.

![Un échange en neuf étapes : l’exploitant demande, les deux vérifications se font et les chiffres reviennent](pictures/sequence-open.png)

Les pages Requêtes et Objets relisent leurs chiffres environ une fois par minute tant que la fenêtre est visible. Appuyez sur **Actualiser** pour les relire immédiatement.

## Le décompte de la nuit

Peser chaque fichier prend trop de temps pour le faire pendant que vous attendez. Un classeur nommé `Watch`, le veilleur, s’en charge donc une fois par nuit. Il commence après les copies de nuit, parcourt les deux réserves une page à la fois et envoie les totaux au programme de comptage.

![Un échange en huit étapes : le veilleur parcourt les copies et les fichiers, puis envoie les totaux](pictures/sequence-night.png)

C’est pourquoi la page Fichiers et les deux premières colonnes de la page Objets sont vides le premier jour d’un nouveau BBS.

## Ce qui est conservé et pendant combien de temps

![Heure, Jour et 90 jours : la taille d’une colonne et sa durée de conservation](pictures/telemetry-kept.png)

Les trois vues sont trois carnets séparés, remplis en même temps. Une minute est oubliée après deux heures, un quart d’heure après deux jours et un jour après 90 jours. Les poids relevés chaque nuit restent 90 jours. La marque d’une version reste 180 jours après sa dernière réponse. Les colonnes de **90 jours** commencent à minuit, heure de Montréal.

Le [registre de la télémétrie](../../workers/telemetry/stores.txt) (en anglais) donne la liste des tables, avec le lecteur et la durée de vie de chacune.

## Quand un chiffre semble faux

| Ce que vous voyez | Ce que cela veut dire | Que faire |
|---|---|---|
| Aucun bouton Télémétrie | Le BBS a été mis en ligne sans le programme de comptage, ou votre compte n’est pas celui d’un exploitant | Lisez [Activer ou désactiver la télémétrie](#activer-ou-désactiver-la-télémétrie) et [la section sur les exploitants](operator.md#ajouter-ou-retirer-un-exploitant) |
| Une zone rayée | Rien n’a été compté à ce moment, le plus souvent parce que le comptage n’avait pas commencé | Rien. La zone sort du graphique avec le temps |
| Un total plus bas que prévu | Quelques sommes ont été perdues. Une somme perdue abaisse le total et ne laisse aucun trou visible | Cherchez `STORE_FAILED` sur `Counts` dans le journal de `ll-bbs-telemetry` |
| Une ligne nommée **Inconnue** (`other` dans le code) | Une visite dont l’étiquette n’est pas dans la liste | C’est normal en petit nombre |
| Peu de requêtes et beaucoup de gens en ligne | Un Bureau ouvert garde une seule ligne ouverte et cette ligne compte à sa fermeture | Rien |
| De vieux chiffres dans Fichiers ou Objets | Le dernier décompte de la nuit n’est pas terminé | Regardez de nouveau le lendemain, puis lisez [la section sur ce décompte](../architecture.md#what-is-counted) (en anglais) |

Un graphique sans erreur dit que les visites comptées se sont bien passées. Il ne prouve pas que le BBS était joignable, parce qu’un visiteur qui n’a jamais réussi à l’atteindre ne laisse aucune visite à compter. Pour le vérifier, ouvrez le BBS à partir d’un autre réseau, ou interrogez `/health` comme dans [Vérifier la version en service](operator.md#vérifier-la-version-en-service).

## Activer ou désactiver la télémétrie

Le lieu d’essai comprend toujours le programme de comptage. Pour votre BBS en service, ajoutez cette ligne à votre fichier de lieu et refaites la mise en ligne.

```
"telemetry": { "live": true }
```

Pour arrêter le comptage, mettez `false` à la place et refaites la mise en ligne. Le programme de comptage a besoin du forfait Workers Paid de Cloudflare. Il n’a ni adresse publique ni secret, et seul votre BBS peut le lire.

---

À lire ensuite : [le guide de l’exploitant](operator.md) · [comment fonctionne le BBS](how-it-works.md) · [glossaire](glossary.md) · [table des matières](contents.md)

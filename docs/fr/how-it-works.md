# Comment fonctionne le BBS

> Traduction du [texte anglais](../how-it-works.md). Si les deux textes diffèrent, suivez le texte anglais.

Un BBS est un babillard électronique, un site où les membres d’une communauté s’écrivent, clavardent et partagent des fichiers. Cette page explique en images comment il fonctionne, pour les lecteurs qui n’écrivent pas de code. Elle présente d’abord les personnes qui l’utilisent et ce qu’elles peuvent y faire. Elle montre ensuite où leurs messages sont conservés et ce qui se passe quand quelqu’un clique sur Envoyer. Si vous êtes développeur, [l’architecture](../architecture.md) (en anglais) traite des mêmes sujets plus en détail.

**Sur cette page :** [Qui utilise le BBS](#qui-utilise-le-bbs) · [Ce que les membres peuvent faire](#ce-que-les-membres-peuvent-faire) · [Les rôles dans un babillard](#les-rôles-dans-un-babillard) · [Où les données sont conservées](#où-les-données-sont-conservées) · [La connexion](#la-connexion) · [L’envoi d’un message](#lenvoi-dun-message) · [Pourquoi le BBS est rapide](#pourquoi-le-bbs-est-rapide) · [Quand quelque chose tombe en panne](#quand-quelque-chose-tombe-en-panne)

## Qui utilise le BBS

Quatre sortes de personnes utilisent un BBS et chacune a des droits différents.

![Le visiteur, le membre, le propriétaire d’un BBS et l’exploitant, avec ce que chacun fait et ce que le BBS lui demande](pictures/people.png)

L’exploitant est la personne qui s’occupe du BBS. Une même personne peut avoir plusieurs de ces rôles, et un exploitant est aussi un membre. Un membre peut également créer son propre BBS, un espace à lui à l’intérieur du BBS principal. Il en est alors le propriétaire et reste un membre ordinaire partout ailleurs.

Les messages sont regroupés dans des babillards, qui sont les discussions du BBS. Les exploitants peuvent les gérer tous, à une exception près. Un babillard privé, où il faut une invitation ou une approbation pour entrer, reste fermé aux exploitants tant qu’il a un responsable (voir [les rôles](#les-rôles-dans-un-babillard)). Si un membre signale un message d’un babillard privé, l’exploitant peut ouvrir seulement ce message et le BBS inscrit cette ouverture dans son journal.

## Ce que les membres peuvent faire

Chaque action d’un membre est traitée par une partie du BBS, qui en conserve aussi le résultat.

![Huit choses que les membres peuvent faire, chacune avec la partie du BBS qui s’en occupe](pictures/services.png)

Les noms dans les bandes grises, comme `Room` ou `Conference`, sont ceux que vous verrez dans le code et dans la [télémétrie](telemetry.md), la fenêtre qui montre aux exploitants à quel point le BBS est utilisé. Si elle indique que `Room` est très actif, par exemple, c’est que des gens sont en train de clavarder.

## Les rôles dans un babillard

Chaque babillard a sa propre liste de rôles. Le tableau commence par le plus limité, et chaque rôle permet aussi tout ce que permettent les lignes au-dessus.

| Rôle | Ce qu’il ajoute |
|---|---|
| Aucun accès | Rien. Les messages sont cachés |
| Observateur | Voit la liste des messages, mais ne peut pas les ouvrir |
| Lecteur | Ouvre les messages, et télécharge les fichiers s’il est connecté comme membre |
| Contributeur | Écrit des messages |
| Approbateur | Décide lesquels des messages en attente sont publiés |
| Modérateur | Retire des messages |
| Responsable | Change les rôles et la description |

Chaque babillard a un rôle général, qui vaut pour tout le monde. Vous pouvez donner à une personne un rôle différent, plus large ou plus limité, et c’est alors celui-là qui compte pour elle. Un club pourrait ainsi laisser tout le monde écrire, demander à trois personnes d’approuver les messages et limiter un membre à la lecture.

Le BBS d’un membre fonctionne comme un babillard et utilise les mêmes rôles. Il a en plus une page d’accueil, des dossiers et sa propre apparence. Le membre qui choisit **Créer mon BBS** en devient le propriétaire et le premier responsable. Il peut le laisser ouvert à tous, approuver chaque personne qui demande à entrer ou le réserver aux invités.

## Où les données sont conservées

Le BBS se compose de quelques programmes et de nombreuses petites bases de données, qui fonctionnent tous chez Cloudflare.

![Le parcours d’une requête, du navigateur au BBS, à ses données et à ses fichiers](pictures/data-plane.png)

- **Le navigateur** affiche le Bureau, l’écran principal du BBS, avec ses icônes et ses fenêtres. Il enregistre aussi certaines pages, pour que vous puissiez les lire sans accès à Internet.
- **Le programme principal**, `ll-bbs`, reçoit toutes les requêtes. Il vérifie qui fait la demande et ce que cette personne a le droit de faire, puis il transmet la requête à la bonne base de données. Il ne conserve rien lui-même.
- **Les bases de données** sont des Durable Objects, un service de Cloudflare. Chaque membre, chaque babillard et chaque salon a la sienne. Quelques-unes servent à tout le BBS, comme celle du répertoire des membres.
- **Les fichiers** sont dans R2, le stockage de fichiers de Cloudflare. `FILES` contient les photos, les sons et les documents. `COPIES` contient les sauvegardes. Chaque nuit, le BBS sauvegarde les bases de données qui ont changé et il garde chaque sauvegarde pendant 30 jours.
- **Le programme de courriel**, `ll-bbs-seal`, est le seul qui peut déchiffrer l’adresse courriel d’un membre. Il le fait pour envoyer un courriel et ne garde pas l’adresse déchiffrée.
- **La télémétrie**, `ll-bbs-telemetry`, compte chaque requête une fois que le BBS y a répondu. [Son guide](telemetry.md) explique ce qu’elle note.

Chaque base de données traite un changement à la fois, et deux personnes ne peuvent donc pas écraser les changements l’une de l’autre. Comme chaque babillard a sa propre base de données, un babillard très fréquenté ne ralentit pas les autres. Chaque nouveau membre reçoit lui aussi sa propre base de données.

[Le guide des données](../data.md) (en anglais) indique ce que le BBS conserve, à quel endroit et pendant combien de temps.

## La connexion

Les membres n’ont pas de mot de passe. Le BBS leur envoie un lien par courriel, et ce lien les connecte.

![Dix étapes : Mara demande un lien, le reçoit par courriel et l’ouvre pour commencer sa session](pictures/sequence-sign-in.png)

Quand Mara ouvre le lien, le BBS le marque comme utilisé et ouvre sa session dans la même opération. Si elle clique deux fois, le lien fonctionne encore pendant cinq minutes et la nouvelle session remplace la première. Un lien qui n’a pas servi fonctionne pendant 24 heures pour toute personne qui l’a en main. Les membres ne devraient donc pas transférer un courriel de connexion.

## L’envoi d’un message

Prenons l’exemple de Mara, une membre qui lit une question dans le babillard Harbour Watch et y répond. Six choses se passent alors.

![Six étapes, du clic de Mara sur Envoyer jusqu’au moment où la télémétrie le compte](pictures/one-click.png)

Les étapes 3 et 4 font en sorte que son message ne puisse pas se perdre. Le BBS enregistre le message dans la base de données de Mara, en même temps qu’une tâche qui dit « remettre ceci à Harbour Watch ». Si Harbour Watch ne répond pas, la tâche est encore là et le BBS réessaie plus tard.

Il arrive que le message se rende à destination, mais que la confirmation se perde. Le BBS envoie alors le message une deuxième fois, avec le même numéro. Harbour Watch reconnaît ce numéro, et le message ne paraît qu’une fois.

![Dix étapes : la confirmation se perd, le BBS envoie de nouveau le message et Harbour Watch reconnaît son numéro](pictures/sequence-message.png)

Si Mara a perdu le droit d’écrire dans Harbour Watch une minute plus tôt, le babillard refuse le message. Elle le retrouve parmi ses brouillons, avec la raison du refus.

## Pourquoi le BBS est rapide

Moins il y a de travail entre un clic et la page, plus le BBS semble rapide. Il fait six choses pour réduire ce travail.

| Ce que fait le BBS | Ce que cela change |
|---|---|
| Cloudflare envoie les images et les scripts à partir d’un centre de données proche du visiteur | Ces fichiers n’ont pas à venir du BBS chaque fois |
| Chaque page publique porte une étiquette qui change avec son texte | Un navigateur qui a déjà la dernière version reçoit un court « rien n’a changé » |
| Quand plusieurs personnes ouvrent le même babillard public presque en même temps, le BBS prépare la page une seule fois | Le babillard lit ses messages une fois pour tout le groupe |
| Le nombre de messages non lus reste en mémoire jusqu’à ce que quelque chose change | Le BBS n’a pas à les recompter à chaque ouverture du Bureau |
| Le BBS retient jusqu’où chaque personne a lu dans un babillard | Il enregistre un nouveau message une fois, au lieu d’en faire une copie pour chaque lecteur |
| L’index de recherche et la télémétrie font leur travail après l’envoi de la page | Le visiteur n’a pas à les attendre |

Le BBS ne partage jamais la page préparée d’un babillard privé. Il vérifie la demande de chaque lecteur auprès du babillard lui-même.

Le nombre de messages non lus est un bon exemple du travail évité. Nous avons fait la mesure avec un membre qui a 50 000 messages, dont 1 500 non lus. Quand le BBS les comptait chaque fois, l’ouverture du Bureau lisait 2 095 lignes dans les bases de données. Elle en lit maintenant 398. [L’étude de capacité](../capacity.md#measured-work-per-question) (en anglais) contient le tableau complet.

## Quand quelque chose tombe en panne

| Ce qui tombe en panne | Ce que les gens remarquent | Ce que fait le BBS |
|---|---|---|
| L’accès à Internet d’un membre | Il peut encore lire les pages enregistrées, et ses messages attendent sur son appareil | Il envoie les messages quand l’accès revient |
| Un babillard | Sa fenêtre signale un problème et les autres fenêtres fonctionnent | Il garde les messages destinés à ce babillard et réessaie |
| Le service de courriel | Les courriels de connexion sont en retard | Il réessaie, et il avertit les exploitants si le problème dure |
| La télémétrie | Rien | Il continue de fonctionner. Les graphiques montreront moins de requêtes qu’il n’y en a eu |
| Une nouvelle version du BBS | Cela dépend du défaut | Un exploitant peut [revenir à la version précédente](operator.md#revenir-à-la-version-précédente) |

---

À lire ensuite : [votre propre BBS, étape par étape](cloudflare.md) · [télémétrie](telemetry.md) · [glossaire](glossary.md) · [index de la documentation](contents.md)

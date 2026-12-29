# Comment fonctionne le BBS

> Traduction du [texte anglais](../how-it-works.md). En cas de différence, l’anglais fait foi.

Cette page explique le BBS en images, pour une personne qui n’a jamais écrit une ligne de code. Elle commence par les gens, passe à ce que le BBS fait pour eux et se termine derrière la réception, là où les messages sont rangés. La page [Architecture](../architecture.md) (en anglais) dit la même chose dans les mots d’un développeur.

**Sur cette page :** [Les gens](#les-gens) · [Les services](#les-services) · [Les rôles dans une discussion](#les-rôles-dans-une-discussion) · [Où se trouvent les données](#où-se-trouvent-les-données) · [La connexion](#la-connexion) · [Le parcours d’un message](#le-parcours-dun-message) · [Pourquoi le BBS reste rapide](#pourquoi-le-bbs-reste-rapide) · [Quand quelque chose tombe en panne](#quand-quelque-chose-tombe-en-panne)

## Les gens

Quatre sortes de personnes se servent d’un BBS. La plupart des règles existent pour donner à chacune la place qui lui convient.

![Visiteur, membre, propriétaire d’un BBS et exploitant : ce que chacun vient faire et ce que le BBS lui demande](pictures/people.png)

La même personne peut tenir plusieurs de ces rôles. Un exploitant est aussi un membre. Un membre qui ouvre un BBS devient propriétaire de cet endroit et reste un membre ordinaire partout ailleurs.

Un exploitant a les droits d’un responsable dans toutes les discussions, à une exception près. Un babillard caché dont quelqu’un s’occupe encore reste fermé aux exploitants aussi. Quand un membre signale un message de ce babillard, ce seul message s’ouvre pour l’exploitant et le journal note l’ouverture.

## Les services

Un membre voit des fenêtres. Derrière chaque fenêtre, une partie du BBS fait le travail et garde le résultat.

![Huit services : discuter, écrire, clavarder, se réunir, partager, chercher, avoir sa place et veiller sur le BBS, chacun avec la partie qui fait le travail](pictures/services.png)

Les noms dans les bandes grises sont ceux que vous retrouvez dans la [télémétrie](telemetry.md) et dans le code. Quand la fenêtre Télémétrie montre que `Room` est très actif, des gens sont en train de clavarder.

## Les rôles dans une discussion

Chaque babillard a sa propre liste de rôles. Un rôle comprend tout ce que permettent les rôles placés au-dessus de lui.

| Rôle | Ce qu’il ajoute |
|---|---|
| Aucun accès | Rien. Les messages restent hors de vue |
| Observateur | Voit la liste des messages, sans pouvoir les ouvrir |
| Lecteur | Ouvre les messages et télécharge les fichiers, s’il est membre |
| Contributeur | Écrit des messages |
| Approbateur | Décide quels messages en attente paraissent |
| Modérateur | Retire des messages |
| Responsable | Change les droits et la description |

Un même rôle s’applique à tout le monde et vous pouvez en donner un autre à une personne, par son nom. Le rôle donné par le nom l’emporte toujours, qu’il soit plus élevé ou plus bas. Par exemple, un club peut laisser tout le monde lire, nommer trois contributeurs et retirer à un membre le droit d’écrire sans toucher aux autres.

Un membre qui choisit **Créer mon BBS** reçoit un babillard avec sa propre entrée : une page d’accueil, des dossiers, une apparence à lui et trois façons d’entrer. Ce BBS peut être ouvert, il peut demander aux gens de faire une demande ou il peut fonctionner sur invitation.

## Où se trouvent les données

Imaginez un bureau. Une seule réception accueille tout le monde. Derrière elle se trouvent de nombreux classeurs et chaque classeur a son propre commis. Seul ce commis ouvre les tiroirs. Deux personnes ne peuvent donc jamais écrire sur la même feuille au même moment.

![Le navigateur, la réception, les classeurs et la réserve, avec le courrier et la télémétrie sur le côté](pictures/data-plane.png)

- **Le navigateur** dessine le Bureau. Il demande ce dont il a besoin et garde certaines pages pour que vous puissiez les lire sans réseau.
- **La réception** est un programme nommé `ll-bbs`. Elle vérifie qui demande et ce que cette personne a le droit de faire. Elle n’a aucun tiroir à elle.
- **Les classeurs** sont ce que Cloudflare appelle des Durable Objects. Chaque membre a le sien, tout comme chaque babillard et chaque salon. Quelques classeurs servent à tout le monde, comme le Répertoire.
- **La réserve** a deux sections. `FILES` garde les photos, les sons et les documents. `COPIES` reçoit chaque nuit une copie des classeurs qui ont changé et la garde 30 jours.
- **La salle du courrier**, `ll-bbs-seal`, est le seul endroit où l’adresse courriel scellée d’un membre peut être ouverte. Elle l’ouvre pour envoyer un courriel et ne garde rien.
- **La personne qui compte**, `ll-bbs-telemetry`, est avisée de chaque visite une fois qu’elle est terminée. La page [Télémétrie](telemetry.md) explique ce qu’elle note.

Cette organisation a un effet pratique. Un babillard très fréquenté a un commis très occupé et les autres babillards ne l’attendent pas. Un membre de plus ajoute un classeur et n’alourdit celui de personne.

La page [Données](../data.md) (en anglais) donne la liste des données conservées, avec l’endroit où se trouve chacune et le temps qu’elle y reste.

## La connexion

Il n’y a aucun mot de passe à choisir, à oublier ou à voler. Le BBS envoie un lien et ce lien ouvre la porte.

![Un échange en dix étapes : Mara demande, la salle du courrier envoie le courriel et son lien ouvre une session](pictures/sequence-sign-in.png)

Le classeur de Mara utilise le lien et ouvre la session d’un seul geste. Après cette première utilisation, le lien s’ouvre encore pendant quelques minutes seulement, au cas où elle aurait cliqué deux fois. Il ne laisse jamais deux sessions derrière lui. Toute personne qui a un lien récent peut s’en servir. Il ne faut donc pas transférer un courriel de connexion.

## Le parcours d’un message

Mara lit une question dans Harbour Watch et y répond. Six choses se passent.

![Six étapes, du clic sur Envoyer au compte de la télémétrie](pictures/one-click.png)

Les étapes 3 et 4 méritent qu’on s’y arrête, parce qu’elles empêchent un message de disparaître. Le commis de Mara écrit le message et, d’un même geste, une note qui dit « livrer ceci à Harbour Watch ». Si Harbour Watch ne répond pas, la note est encore là et le commis réessaie plus tard. Si la livraison réussit et que la confirmation se perd en chemin, le deuxième essai a le même numéro que le premier et Harbour Watch le reconnaît. Le message paraît une seule fois.

![Un échange en dix étapes : la confirmation se perd, la livraison recommence et le babillard reconnaît le numéro](pictures/sequence-message.png)

Si Harbour Watch refuse le message, parce que Mara a perdu le droit d’y écrire une minute plus tôt, le texte lui revient comme brouillon, avec le motif.

## Pourquoi le BBS reste rapide

Une page semble rapide quand il y a peu de travail entre le clic et la réponse. Le BBS a six habitudes pour y arriver.

| Habitude | Dans le bureau |
|---|---|
| Cloudflare remet lui-même les images et les scripts de la page, tout près du visiteur | Les dépliants sont dans un présentoir près de la porte et personne ne fait la file pour en prendre un |
| Une page publique a une marque qui change avec son texte. Un navigateur qui a déjà la même page reçoit un court « rien n’a changé » | « Vous avez la dernière édition, gardez-la » |
| Quand beaucoup de gens ouvrent le même babillard ouvert presque en même temps, ils reçoivent la même réponse | Le commis lit l’avis à voix haute une seule fois pour tout le groupe |
| Le nombre de lettres non lues reste dans la mémoire du commis d’un membre jusqu’à ce qu’une lettre change | Le commis se souvient du nombre et recompte quand le courrier arrive |
| Un nouveau message n’écrit rien dans les classeurs de ses lecteurs. Chaque lecteur a un signet | Un seul livre sur la table et un signet pour chaque lecteur |
| Les tâches comme la recherche et la télémétrie se font après la réponse | Le classement se fait une fois le visiteur parti |

Un babillard fermé n’entre jamais dans une réponse partagée. Ses lecteurs interrogent toujours son propre commis.

Le compte des lettres non lues montre ce qu’une petite habitude peut faire. Nous avons mesuré un membre qui a 50 000 lettres, dont 1 500 non lues. L’ouverture du Bureau lisait 2 095 lignes et elle en lit maintenant 398. Un nouvel enregistrement du même brouillon est passé de 1 723 lignes à 23. Le tableau est dans [Capacité](../capacity.md#measured-work-per-question) (en anglais).

## Quand quelque chose tombe en panne

| Ce qui tombe en panne | Ce que les gens voient | Ce que fait le BBS |
|---|---|---|
| Le réseau d’un membre | Les pages enregistrées restent lisibles et les messages attendent leur tour sur l’appareil | Il les envoie au retour du réseau |
| Un babillard | Sa fenêtre signale un problème. Les autres fonctionnent | Les livraisons qui lui sont destinées attendent et sont reprises |
| Le service de courriel | Un courriel de connexion est en retard | Il réessaie et alerte les exploitants si le problème dure |
| La télémétrie | Rien | Le BBS continue. Le graphique montre moins que ce qui s’est passé |
| Une nouvelle version | Cela dépend du défaut | Un exploitant peut [revenir à la version d’avant](operator.md#revenir-à-la-version-davant) |

---

À lire ensuite : [votre propre BBS étape par étape](cloudflare.md) · [télémétrie](telemetry.md) · [glossaire](glossary.md) · [table des matières](contents.md)

# Glossaire

> Traduction du [texte anglais](../glossary.md). En cas de différence, l’anglais fait foi.

Voici les mots que vous rencontrez dans ce projet, par ordre alphabétique. La troisième colonne indique où vous voyez chacun d’eux.

| Mot | Ce qu’il veut dire | Où vous le rencontrez |
|---|---|---|
| Alarme | Une note qu’un classeur se laisse à lui-même, pour se réveiller et finir une tâche | [Le travail pour un autre objet](../architecture.md#work-for-another-object) |
| Babillard | Une discussion, avec ses messages et sa propre liste de droits | [Les rôles dans une discussion](how-it-works.md#les-rôles-dans-une-discussion) |
| BBS | « Bulletin board system », ou babillard électronique. Dans les années 1980 et 1990, un ordinateur que les gens appelaient par téléphone pour y laisser des messages | [Histoire](../history.md) |
| Binding | La permission, pour un Worker, d’utiliser une seule chose, comme un bucket ou un autre Worker | Les fichiers nommés `wrangler.jsonc` |
| Bucket | Une réserve pour les fichiers dans Cloudflare R2 | [Étape 6](cloudflare.md#6-créer-les-réserves) |
| Cache | Une copie gardée près du lecteur, pour ne pas demander l’original chaque fois | [Pourquoi le BBS reste rapide](how-it-works.md#pourquoi-le-bbs-reste-rapide) |
| Commit | Un état enregistré du code, avec son propre numéro. Chaque version du BBS en nomme un | [Mettre en ligne un changement](operator.md#mettre-en-ligne-un-changement) |
| DNS | La liste publique qui dit quel ordinateur répond pour chaque adresse | [Étape 3](cloudflare.md#3-apporter-un-domaine) |
| Domaine | L’adresse que les gens tapent, comme `example.com` | [Étape 3](cloudflare.md#3-apporter-un-domaine) |
| Durable Object | Un petit classeur avec un seul commis. Chaque membre, chaque babillard et chaque salon a le sien | [Où se trouvent les données](how-it-works.md#où-se-trouvent-les-données) |
| Edge | Les ordinateurs de Cloudflare qui sont le plus près du visiteur | [Architecture](../architecture.md#request-path) |
| ETag | Une marque qui change quand une page change. Elle permet au navigateur de garder la copie qu’il a | [Le travail partagé entre les lecteurs](../architecture.md#sharing-work-among-readers) |
| Exploitant | La personne qui s’occupe du BBS. Les anciens BBS disaient « sysop » | [Le guide de l’exploitant](operator.md) |
| Fichier statique (static asset) | Un fichier tout prêt, comme une image, remis sans interroger le BBS | [Architecture](../architecture.md#request-path) |
| Lieu | L’endroit où fonctionne une version : votre ordinateur, l’essai ou le BBS en service | [Choisir un lieu](operator.md#choisir-un-lieu) |
| Lieu d’essai | Un deuxième BBS complet, en ligne, pour les répétitions. Son nom court est `next` | [Étape 8](cloudflare.md#8-faire-un-essai-en-ligne) |
| Ligne | Une entrée dans un classeur, comme une lettre ou un réglage | [Télémétrie](telemetry.md#la-page-objets) |
| Lobby | Un classeur qui garde les lignes des Bureaux ouverts, pour leur annoncer les nouveautés | [Board](../areas/board.md) |
| Médiane | La valeur du milieu : la moitié des valeurs sont plus petites et l’autre moitié plus grandes. La télémétrie l’appelle « Temps typique » | [Télémétrie](telemetry.md#la-page-requêtes) |
| Migration | Un changement numéroté de la forme d’un classeur, fait une seule fois et dans l’ordre | [Architecture](../architecture.md#releases) |
| Mise en ligne (release) | Une version qui va en ligne | [Mettre en ligne un changement](operator.md#mettre-en-ligne-un-changement) |
| Porte d’entrée | Une façon d’entrer dans le BBS, comme « envoyer ce brouillon ». Les développeurs disent « route » ou « endpoint » | [doors.txt](../../workers/bbs/doors.txt), [Télémétrie](telemetry.md#la-page-requêtes) |
| R2 | L’espace de rangement de Cloudflare pour les fichiers | [Étape 6](cloudflare.md#6-créer-les-réserves) |
| Remplaçant (stand-in) | Un Worker qui joue le rôle du service de courriel pendant l’essai | [Choisir un lieu](operator.md#choisir-un-lieu) |
| Requête | Une question qu’un navigateur pose au BBS | [Télémétrie](telemetry.md#la-page-requêtes) |
| Resend | L’entreprise qui livre les courriels de connexion | [Étape 2](cloudflare.md#2-ouvrir-deux-comptes) |
| Seal | Le Worker qui ferme et ouvre les adresses courriel et qui envoie les courriels | [Données](../data.md#email-addresses) |
| Secret | Un réglage qu’un seul Worker peut lire | [Étape 7](cloudflare.md#7-définir-les-secrets) |
| Secrets Store | Le coffre-fort d’un compte Cloudflare. Une clé y entre et personne ne peut la relire | [Étape 5](cloudflare.md#5-mettre-la-clé-du-courriel-au-coffre-fort) |
| Serveur de noms (nameserver) | L’ordinateur qui répond aux questions sur un domaine | [Étape 3](cloudflare.md#3-apporter-un-domaine) |
| Simulation (dry run) | La répétition d’une commande, sans rien envoyer | [Étape 8](cloudflare.md#8-faire-un-essai-en-ligne) |
| Tail Worker | Un Worker qui est avisé d’une visite une fois qu’elle est terminée | [Télémétrie](telemetry.md#comment-une-visite-devient-un-chiffre) |
| Terminal | La fenêtre où vous tapez des commandes | [Étape 1](cloudflare.md#1-essayer-chez-vous) |
| Worker | Un programme qui fonctionne sur les ordinateurs de Cloudflare | [Huit mots](cloudflare.md#huit-mots-avant-de-commencer) |
| Wrangler | L’outil de Cloudflare pour le terminal | [Étape 5](cloudflare.md#5-mettre-la-clé-du-courriel-au-coffre-fort) |

[Table des matières de la documentation](contents.md)

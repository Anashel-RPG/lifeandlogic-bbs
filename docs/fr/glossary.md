# Glossaire

> Traduction du [texte anglais](../glossary.md). Si les deux textes diffèrent, suivez le texte anglais.

Voici les mots que vous rencontrerez dans le projet, par ordre alphabétique. Certains sont des noms que seul notre code utilise, comme *door* ou *print*. La dernière colonne indique où vous verrez chaque mot. Les pages Architecture, Données et Histoire sont en anglais.

| Mot | Ce qu’il veut dire | Où vous le verrez |
|---|---|---|
| Alarme | Un rappel qu’un Durable Object se programme lui-même, pour terminer une tâche plus tard | [Le travail pour un autre objet](../architecture.md#work-for-another-object) |
| Babillard | Une discussion, avec ses messages et sa propre liste de rôles | [Les rôles dans un babillard](how-it-works.md#les-rôles-dans-un-babillard) |
| BBS | « Bulletin board system », ou babillard électronique. Dans les années 1980 et 1990, un ordinateur que les gens appelaient par téléphone pour lire et laisser des messages | [Histoire](../history.md) |
| BBS d’essai | Un deuxième BBS complet, qui sert à essayer une version avant de la donner aux membres | [Étape 8 de l’installation](cloudflare.md#8-mettre-un-bbs-dessai-en-ligne) |
| Binding | La permission, pour un Worker, d’utiliser quelque chose, comme un bucket ou un autre Worker | Les fichiers nommés `wrangler.jsonc` |
| Bucket | Un dossier de stockage dans R2, le stockage de fichiers de Cloudflare | [Étape 6 de l’installation](cloudflare.md#6-créer-lespace-de-stockage) |
| Cache | Une copie gardée près du lecteur, pour ne pas demander l’original chaque fois | [Pourquoi le BBS est rapide](how-it-works.md#pourquoi-le-bbs-est-rapide) |
| Commit | Une version enregistrée du code, avec son propre numéro. Chaque version du BBS indique le commit dont elle vient | [Mettre une nouvelle version en ligne](operator.md#mettre-une-nouvelle-version-en-ligne) |
| DNS | Le système public qui dit quel ordinateur répond pour chaque adresse Web | [Étape 3 de l’installation](cloudflare.md#3-relier-un-domaine) |
| Domaine | L’adresse que les gens tapent, comme `example.com` | [Étape 3 de l’installation](cloudflare.md#3-relier-un-domaine) |
| Door | Le nom que notre code donne à une route, c’est-à-dire une sorte de requête que le BBS accepte, comme « envoyer ce brouillon » | [doors.txt](../../workers/bbs/doors.txt), [Télémétrie](telemetry.md#la-page-requêtes) |
| Durable Object | Une petite base de données de Cloudflare qui traite un changement à la fois. Chaque membre, chaque babillard et chaque salon a la sienne | [Où les données sont conservées](how-it-works.md#où-les-données-sont-conservées) |
| Edge | Les ordinateurs de Cloudflare les plus proches du visiteur | [Architecture](../architecture.md#request-path) |
| Empreinte (print) | Un code calculé à partir d’une adresse courriel ou d’un secret. Le BBS peut comparer deux empreintes, mais il ne peut pas retrouver l’original à partir d’une empreinte | [Données](../data.md#email-addresses) |
| ETag | Une étiquette qui change quand une page change. Elle dit au navigateur si la copie qu’il a déjà est encore bonne | [Le travail partagé entre les lecteurs](../architecture.md#sharing-work-among-readers) |
| Exploitant | La personne qui s’occupe du BBS, autrefois appelée « sysop » | [Le guide de l’exploitant](operator.md) |
| Fichier statique (static asset) | Un fichier identique pour tout le monde, comme une image. Cloudflare l’envoie sans interroger le BBS | [Architecture](../architecture.md#request-path) |
| Ligne (row) | Une entrée dans une base de données, comme un message ou un réglage | [Télémétrie](telemetry.md#la-page-objets) |
| Live | Le BBS en service, celui que vos membres utilisent. L’autre est le BBS d’essai | [Choisir le bon BBS](operator.md#choisir-le-bon-bbs) |
| Lobby | Le Durable Object qui garde le contact avec les Bureaux ouverts et leur dit quand il y a du nouveau | [La liste des babillards](../areas/board.md) |
| Médiane | La valeur du milieu : la moitié des valeurs sont plus petites et l’autre moitié plus grandes. La télémétrie l’appelle « Temps typique » | [Télémétrie](telemetry.md#la-page-requêtes) |
| Migration | Un changement numéroté de la structure d’une base de données. Chacun est appliqué une seule fois, dans l’ordre | [Architecture](../architecture.md#releases) |
| Mise en ligne (release) | L’envoi d’une version sur l’un de vos BBS en ligne | [Mettre une nouvelle version en ligne](operator.md#mettre-une-nouvelle-version-en-ligne) |
| Next | Le nom court du BBS d’essai dans les commandes et chez Cloudflare | [Aide-mémoire](cheat-sheet.md) |
| Place | Le nom que notre code donne à l’endroit où une version fonctionne : votre ordinateur, le BBS d’essai ou le BBS en service. Le fichier `place.json` contient ses réglages | [Choisir le bon BBS](operator.md#choisir-le-bon-bbs) |
| R2 | Le stockage de fichiers de Cloudflare | [Étape 6 de l’installation](cloudflare.md#6-créer-lespace-de-stockage) |
| Remplaçant (stand-in) | Un Worker qui prend la place du service de courriel sur le BBS d’essai | [Choisir le bon BBS](operator.md#choisir-le-bon-bbs) |
| Requête | Une question qu’un navigateur pose au BBS | [Télémétrie](telemetry.md#la-page-requêtes) |
| Resend | L’entreprise qui achemine les courriels du BBS | [Étape 2 de l’installation](cloudflare.md#2-ouvrir-deux-comptes) |
| Seal | Le Worker qui chiffre et déchiffre les adresses courriel et qui envoie les courriels. Dans le code, une adresse « sealed » est une adresse chiffrée | [Données](../data.md#email-addresses) |
| Secret | Un réglage privé, comme une clé de chiffrement, qui n’est pas écrit dans le code | [Étape 7 de l’installation](cloudflare.md#7-définir-les-secrets) |
| Secrets Store | La partie d’un compte Cloudflare qui garde les clés. Une clé enregistrée n’est plus affichée | [Étape 5 de l’installation](cloudflare.md#5-enregistrer-la-clé-du-courriel) |
| Serveur de noms (nameserver) | Un ordinateur qui contient les enregistrements DNS d’un domaine | [Étape 3 de l’installation](cloudflare.md#3-relier-un-domaine) |
| Simulation (dry run) | L’essai d’une commande, sans rien envoyer | [Étape 8 de l’installation](cloudflare.md#8-mettre-un-bbs-dessai-en-ligne) |
| Tail Worker | Un Worker qui reçoit une trace de chaque requête une fois que le BBS y a répondu | [Télémétrie](telemetry.md#comment-les-requêtes-sont-comptées) |
| Terminal | La fenêtre où vous tapez des commandes | [Étape 1 de l’installation](cloudflare.md#1-essayer-le-bbs-chez-vous) |
| Worker | Un programme qui fonctionne sur les ordinateurs de Cloudflare | [Huit mots de Cloudflare](cloudflare.md#huit-mots-de-cloudflare) |
| Wrangler | L’outil de Cloudflare pour la ligne de commande | [Étape 5 de l’installation](cloudflare.md#5-enregistrer-la-clé-du-courriel) |

[Index de la documentation](contents.md)

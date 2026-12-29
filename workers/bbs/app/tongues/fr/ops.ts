// follows: simple
// The words of the reports and of the operator's windows in French.
import { number } from '../../kit/words';
import type { Pack } from '../types';

/** French keeps the singular for 0 and 1. */
const some = (n: number, one: string, many = `${one}s`): string => `${number(n)} ${n < 2 ? one : many}`;
const THING: Pack['ops']['THING'] = { post: 'Message', letter: 'Message privé', line: 'Ligne de clavardage', profile: 'Profil', file: 'Fichier', other: 'Élément' };
/** Who wrote or sent it. No name follows « de », which would need its first letter. */
const from = (kind: string, who: string): string => `${THING[kind] ?? THING['other']!} ${kind === 'line' ? 'envoyée' : 'envoyé'} par ${who}`;
const REFUSED = {
  old: 'Le texte de cet élément a quitté le BBS. Il ne peut pas revenir. Vous pouvez encore fermer le signalement.',
  barred: 'Ce membre est exclu. Une suspension ouvrirait de nouveau son adresse. Pour le suspendre, levez d’abord l’exclusion dans Membres.',
  kept: 'Ce membre est un exploitant. Retirez d’abord son adresse des exploitants du BBS.',
};
const EACH = { hour: 'minute', day: 'quart d’heure', days: 'jour' } as const, BUSIEST = { hour: 'Minute la plus active', day: 'Quart d’heure le plus actif', days: 'Jour le plus actif' } as const;
const logged = 'Le journal le conserve avec votre nom.';

export const ops: Pack['ops'] = {
  REASON: {
    spam: 'Pourriel ou publicité', harass: 'Harcèlement ou menace', hate: 'Propos haineux', illegal: 'Contenu illégal', copyright: 'Droit d’auteur',
    child: 'Image sexuelle ou violente d’un enfant', underage: 'Personne de moins de 16 ans', other: 'Autre motif',
  },
  REFUSED,
  THING,
  REPORT: {
    title: 'Signalement', welcome: 'L’image d’un accueil', reason: 'Motif', what: 'Ce qui s’est passé', cancel: 'Annuler', send: 'Envoyer le signalement', sending: 'Envoi du signalement…',
    promise: 'L’exploitant du BBS lit votre signalement. La personne concernée ne sait pas qui l’a envoyé.',
    child: 'Cet élément se ferme immédiatement pour tout le monde et l’exploitant avise la police. Ne le copiez pas et ne l’envoyez à personne. '
      + 'Appelez le 911, ou le numéro d’urgence de votre région, si un enfant est en danger maintenant.',
    sure: 'Signaler une image d’un enfant', sureText: 'Vous allez signaler une image sexuelle ou violente d’un enfant. L’élément se ferme immédiatement pour tout le monde et l’exploitant écrit à la police. '
      + 'Pour toute autre raison, revenez et choisissez un autre motif.', back: 'Revenir', yes: 'Envoyer ce signalement',
    choose: 'Choisissez un motif, puis envoyez votre signalement.',
    nothing: 'Il n’y a rien à signaler ici. Ouvrez un message, une ligne, un fichier ou un profil, puis choisissez Signaler.',
    by: (kind, who, where = '') => `${from(kind, who)}${where ? ` dans « ${where} »` : ''}`,
    untitled: '(sans objet)', received: 'Signalement reçu', number: 'Numéro', sent: 'Envoi', later: 'La réponse de l’exploitant arrive dans Signalements.', all: 'Ouvrir Signalements', done: 'Terminé',
    unsent: 'Votre signalement n’est pas envoyé', unsentText: 'Le texte que vous avez écrit est perdu si vous fermez cette fenêtre.', keep: 'Continuer à écrire', discard: 'Jeter',
  },
  REPORTS: {
    title: 'Signalements', label: 'Mes signalements', number: (n) => `Signalement ${n}`, about: 'Motif', sent: 'Envoi', answer: 'Réponse',
    waiting: 'en attente d’une réponse', answered: 'réponse reçue', none: 'L’exploitant a fermé ce signalement.', older: 'Signalements précédents',
    order: (n, more) => `${more ? 'Plus de ' : ''}${some(n, 'signalement')}, les plus récents d’abord`,
  },
  CONSOLE: {
    title: 'Console de l’exploitant',
    members: (n) => some(n, 'membre'),
    online: (n) => `${some(n, 'personne')} en ligne`, letters: (n, most) => `Courriels envoyés aujourd’hui : ${n} sur ${most}`,
    tabs: 'Ce qui attend', open: 'Signalements à décider', closed: 'Signalements décidés', pending: 'Messages à approuver',
    sealed: 'Sous scellé (police)', acts: 'Gestes de l’exploitant', order: 'Les plus récents d’abord', most: 'Sans responsable d’abord, puis ceux qui ont le plus de messages',
    unled: 'aucun responsable', name: 'Personne ne gère un babillard marqué « aucun responsable ». Ouvrez-le et donnez ce rôle à quelqu’un.',
    reason: 'Motif', what: 'Élément signalé', number: 'Numéro', at: 'Réception', conference: 'Babillard', waits: 'En attente',
    by: (kind, who) => `${THING[kind] ?? THING['other']!} : ${who}`, profile: (who) => `Profil : ${who}`, times: (n) => some(n, 'signalement'),
    messages: (n) => some(n, 'message'), older: 'Signalements précédents', noneDecided: 'Aucun signalement n’est encore décidé.',
    settings: 'Réglages du BBS', signUps: 'De nouvelles personnes peuvent s’inscrire', holdNew: 'Les premiers messages d’un nouveau membre attendent une approbation',
    why: 'Motif pour le journal', save: 'Enregistrer les réglages', undo: 'Annuler', saving: 'Enregistrement des réglages…', saved: 'Les réglages sont enregistrés.',
    needWhy: `Écrivez le motif. ${logged}`,
    shut: 'Les visiteurs liront que les inscriptions sont fermées. Rien ne change pour les membres.', opened: 'Toute personne de 16 ans ou plus pourra ouvrir un compte.',
    held: 'Les premiers messages de chaque nouveau membre attendront un approbateur.', free: 'Les messages des nouveaux membres paraîtront immédiatement.',
  },
  VERDICT: {
    nothing: { label: 'Fermer le signalement', more: 'L’élément reste comme il est.', act: 'Fermer le signalement', done: 'Fermé sans action' },
    shows: { label: 'Fermer le signalement et montrer l’élément', more: 'Tout le monde peut voir l’élément de nouveau et son auteur reçoit votre motif.', act: 'Fermer et montrer l’élément',
      done: 'Élément montré de nouveau' },
    fold: { label: 'Replier l’élément', more: 'Les autres membres voient une ligne à sa place et ne peuvent pas l’ouvrir. Son auteur reçoit votre motif.', act: 'Replier l’élément', done: 'Élément replié' },
    line: { label: 'Replier la ligne', more: 'Personne ne peut plus lire cette ligne dans le salon. Son auteur reçoit votre motif.', act: 'Replier la ligne', done: 'Ligne repliée' },
    restore: { label: 'Montrer l’élément de nouveau', more: 'Tout le monde peut le voir de nouveau et son auteur reçoit votre motif.', act: 'Montrer l’élément', done: 'Élément montré de nouveau' },
    remove: { label: 'Retirer l’élément', more: 'Personne ne peut plus le lire. Son auteur reçoit un message avec votre motif.', act: 'Retirer l’élément', done: 'Élément retiré' },
    whole: {
      label: 'Retirer le message qui contient ce fichier', more: 'Personne ne peut plus le lire, y compris son texte et ses autres fichiers. Son auteur reçoit un message avec votre motif.',
      act: 'Retirer le message', done: 'Message retiré',
    },
    suspend: {
      label: 'Suspendre le membre', more: 'Ses sessions se ferment immédiatement sur chaque appareil et votre motif lui est montré. Ses messages restent.', act: 'Suspendre le membre', done: 'Membre suspendu',
    },
    ban: {
      label: 'Exclure le membre', more: 'Le compte se ferme et son adresse ne peut plus servir à une inscription. Votre motif part par courriel.', act: 'Exclure le membre', done: 'Membre exclu',
    },
    free: {
      label: 'Rendre l’élément', more: 'Le signalement était une erreur. L’élément s’ouvre de nouveau et le signalement attend votre décision.', act: 'Rendre l’élément', done: 'Élément rendu',
    },
    seal: {
      label: 'Mettre l’élément sous scellé pour la police', more: 'Il se ferme immédiatement pour tout le monde, vous y compris, et sa copie est conservée comme preuve. Cette action est définitive.',
      act: 'Mettre sous scellé', done: 'Élément mis sous scellé',
    },
  },
  SHORT: { words: 'Écrivez le motif en quelques mots.' },
  DAYS: [['1', '1 jour'], ['3', '3 jours'], ['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['none', 'Aucune date de fin']],
  CASE: {
    title: 'Dossier', reported: (n) => some(n, 'signalement'), head: (n) => `Signalement ${n}`, about: 'Au sujet de', at: 'Réception', by: 'Signalé par', times: 'Signalements', note: 'Ses mots',
    state: 'État',
    open: 'à décider', closed: 'décidé', sealed: 'sous scellé', folded: 'replié', close: 'Fermer', again: 'Décider de nouveau',
    within: (what, where) => `${what} dans « ${where} »`, item: 'Ce qui a été signalé',
    before: 'Avant', after: 'Après', gone: 'L’élément n’existe plus. Le signalement reste ici.',
    untitled: '(sans objet)', download: 'Télécharger', downloadIt: (name) => `Télécharger ${name}`,
    decision: 'Décision', days: 'Durée', why: 'Motif', choose: 'Décider', needChoice: 'Choisissez d’abord une décision.',
    reads: { both: 'La personne qui a fait le signalement et l’auteur reçoivent tous les deux ce motif.', reporter: 'La personne qui a fait le signalement reçoit ce motif.',
      nobody: 'Le journal conserve ce motif. La personne qui a fait le signalement lit seulement que l’élément est sous scellé.' },
    needWhy: 'Écrivez le motif.',
    deciding: 'Inscription de la décision…', decided: 'La décision est prise et le membre qui a fait le signalement a la réponse.',
    aged: 'Les mots de ce signalement ont quitté le BBS 180 jours après la décision.',
    withheld: 'L’élément a été mis sous scellé pour la police avec un autre dossier.', closeIt: 'Vous pouvez fermer ce signalement.',
    meanwhile: 'L’élément a été mis sous scellé pour la police entre-temps. Voici le dossier à jour.',
    newer: 'Un autre signalement est arrivé entre-temps. Voici le dossier à jour.', over: 'La période légale est terminée et l’élément sous scellé est détruit.',
    sealedNow: 'L’élément est sous scellé. Suivez les étapes de cette fenêtre.', freed: 'L’élément est ouvert de nouveau. Décidez maintenant du signalement.', written: 'L’avis est dans le journal.',
  },
  SEALED: {
    facts: 'L’élément sous scellé', told: 'Police avisée', notYet: 'Pas encore', ends: 'Conservé jusqu’au', file: (n, all) => (all === 1 ? 'Fichier' : `Fichier ${n}`),
    given: 'Copie remise', print: (p) => `Empreinte SHA-256 ${p}`,
    checked: (when) => `Ces étapes ont été vérifiées par rapport à la loi le ${when}. Elles ne sont pas un avis juridique.`, close: 'Fermer',
    mistake: 'Un signalement envoyé par erreur', mistakeText: 'L’élément est fermé et ses mots restent à leur place jusqu’à ce que vous inscriviez l’avis à la police. '
      + 'Quand vous savez que le signalement était une erreur, rendez l’élément. Interrogez le membre qui l’a signalé et ne demandez pas ce que l’élément montre.',
    known: 'Comment vous le savez', knownHint: logged, needKnown: 'Écrivez comment vous savez que le signalement était une erreur.', free: 'Rendre l’élément',
    freeSure: 'Rendre cet élément ?', freeText: 'Toutes les personnes qui pouvaient voir l’élément le voient de nouveau. Dans le doute, gardez-le fermé et avisez la police.', keep: 'Le garder fermé',
    police: 'Avis à la police', day: 'Jour', time: 'Heure', words: 'À qui vous avez écrit',
    wordsHint: 'Le service de police et le numéro de son dossier. La période légale commence à cet avis et l’élément ne peut plus être rendu.',
    write: 'Inscrire l’avis au dossier', needDay: 'Donnez le jour et l’heure de l’avis. Ils ne peuvent pas dépasser le moment présent.', needWords: 'Écrivez le service de police que vous avez avisé.',
    copy: 'Copie pour la police',
    once: 'Le BBS remet cette copie une seule fois, dans un seul fichier que vous n’ouvrez jamais. Prenez-la quand le policier la demande, sur l’appareil où elle restera.',
    asked: 'Qui l’a demandée', askedHint: logged, needAsked: 'Écrivez le nom du policier qui a demandé la copie.',
    take: 'Enregistrer l’unique copie', retake: 'Enregistrer la même copie',
    broken: (hour) => `Si le téléchargement s’est arrêté, enregistrez la même copie de nouveau avant ${hour}. Chaque essai est inscrit au journal.`, copying: 'Préparation de la copie…',
    short: 'Écrivez de qui il s’agit en quelques mots.',
    saved: 'La copie est en route vers les téléchargements de cet appareil. Vérifiez qu’elle y est. Son empreinte est dans cette fenêtre.',
    first: 'Inscrivez d’abord l’avis à la police.', already: 'La copie a déjà été remise. Seul l’exploitant qui l’a prise peut l’enregistrer de nouveau, pendant une heure.',
  },
  MEMBERS: {
    title: 'Membres', label: 'Membres', order: 'Par ordre alphabétique',
    search: 'Nom', name: 'Nom', seen: 'Dernière visite', reports: 'Signalements', standing: 'Compte', suspend: 'Suspendre…', unsuspend: 'Lever la suspension ou l’exclusion…',
    ban: 'Exclure…', erase: 'Supprimer le compte…', unbar: 'Adresse exclue…',
    shown: (n, more) => (!more ? some(n, 'membre') : n < 2 ? 'Le premier membre' : `Les ${number(n)} premiers membres`), more: 'Plus de membres',
    standings: { new: 'inscription à terminer', member: 'membre', suspended: 'suspendu', leaving: 'en départ', barred: 'exclu' },
  },
  ACT: {
    suspend: { title: 'Suspendre un membre', act: 'Suspendre',
      text: (who) => `Les sessions ouvertes par ${who} se ferment immédiatement sur chaque appareil et votre motif s’y affiche. `
        + 'Ses messages et ses fichiers restent. Ce membre peut encore copier ou supprimer son compte.' },
    unsuspend: { title: 'Ouvrir un compte de nouveau', act: 'Ouvrir le compte', text: (who) => `${who} peut se connecter de nouveau immédiatement et retrouve ses messages, ses fichiers et ses réglages.` },
    ban: { title: 'Exclure un membre', act: 'Exclure', text: (who) => `Le compte « ${who} » se ferme et son adresse ne peut plus servir à une inscription. Votre motif part par courriel.` },
    erase: { title: 'Supprimer un compte', act: 'Supprimer…',
      text: (who) => `Faites-le après avoir vérifié les faits, pour une personne de moins de 16 ans par exemple. Le compte « ${who} » prend fin définitivement et une autre question vient avant.` },
    sure: { title: 'Supprimer ce compte définitivement ?', act: 'Supprimer définitivement', keep: 'Garder le compte',
      text: (who, num) => `Le profil, la Boîte aux lettres, les fichiers et les réglages du compte « ${who} » (${num}) sont effacés. `
        + 'Les messages que d’autres ont reçus restent, signés « Ancien membre ». '
        + 'Une publication qui a des réponses devient « Message retiré par son auteur ». Cette action est définitive.' },
    days: 'Durée', why: 'Motif', cancel: 'Annuler', needWhy: 'Écrivez le motif. Le journal le conserve et le membre peut le lire.', doing: 'Un instant…', number: 'Numéro', close: 'Fermer',
    nobody: 'Le BBS n’a aucun membre avec ce numéro. Ouvrez Membres et choisissez-y la personne.',
    refused: { barred: REFUSED.barred, kept: REFUSED.kept, self: 'Vous ne pouvez pas faire cette action sur votre propre compte.', gone: 'Ce compte a pris fin. Il n’y a plus rien à changer.',
      'suspend-first': 'Suspendez d’abord le membre. Un compte se supprime seulement quand il est suspendu.',
      sealed: 'Un élément de ce membre est sous scellé pour la police. Le compte reste jusqu’à la fin de la période légale.' },
    done: { suspend: (who) => `Compte suspendu : ${who}.`, unsuspend: (who) => `Compte ouvert de nouveau : ${who}.`,
      ban: (who) => `Compte exclu : ${who}.`, erase: (who) => `Suppression du compte en cours : ${who}.` },
  },
  UNBAR: {
    title: 'Adresse exclue', head: 'Adresse exclue',
    text: 'Une adresse reste exclue après la fin de son compte. Tapez-la ici pour lever l’exclusion. La réponse est la même quand l’adresse n’a jamais été exclue. Vérifiez donc comment vous l’avez écrite.',
    email: 'Adresse', act: 'Lever l’exclusion', needEmail: 'Écrivez une adresse courriel complète.', needWhy: 'Écrivez le motif. Le journal le conserve avec votre nom et sans l’adresse.',
    close: 'Fermer', done: 'Si cette adresse était exclue, l’exclusion est levée.',
  },
  NOTICE: {
    title: 'Avis à tous', text: 'Avis', mail: 'Le mettre aussi dans chaque Boîte aux lettres', send: 'Envoyer à tous', cancel: 'Annuler',
    need: 'Écrivez d’abord l’avis.', sending: 'Envoi de l’avis…', done: 'L’avis est envoyé.',
    now: `Tout le monde le voit en haut de l’écran, maintenant ou à la prochaine visite, jusqu’à ce que chaque personne le ferme. ${logged}`,
    unsent: { title: 'Partir sans envoyer ?', text: 'Ce que vous avez écrit dans cette fenêtre n’est pas envoyé.', leave: 'Ne pas envoyer' },
    up: 'À l’écran maintenant', down: 'Retirer l’avis', taking: 'Retrait de l’avis…', gone: 'L’avis est retiré.',
  },
  LOG: { title: 'Journal', label: 'Gestes des exploitants', order: 'Les plus récents d’abord', at: 'Quand', who: 'Qui', what: 'Geste et motif', more: 'Lignes précédentes' },
  TELEMETRY: {
    title: 'Télémétrie', pages: 'Pages de la télémétrie', range: 'Période', ranges: { hour: 'Heure', day: 'Jour', days: '90 jours' }, refresh: 'Actualiser', asking: 'Un instant…',
    fresh: 'Les chiffres sont à jour.',
    at: (when) => `À ${when}`, since: (when) => `Chiffres comptés depuis le ${when}`, busy: 'Les plus actives d’abord', heaviest: 'Les plus lourds d’abord',
    nobody: 'Aucune requête n’est encore comptée.',
    // The requests
    requests: 'Requêtes', errors: 'Erreurs', half: 'Temps typique', slow: 'Où commence le dixième le plus lent', halfShort: 'Typique', slowShort: 'Dixième le plus lent',
    ways: 'Entrées, les plus actives d’abord', way: 'Entrée', doors: { page: 'Une page du BBS', none: 'Une adresse qui n’existe pas', other: 'Inconnue' },
    openLines: 'La ligne d’un Bureau ouvert compte à sa fermeture.',
    now: 'Maintenant', today: 'Aujourd’hui', uncounted: 'non compté', striped: 'Rayures : non compté.', quiet: 'Aucune requête.',
    column: (n, bad) => `${some(n, 'requête')}, ${some(bad, 'erreur')}`, release: (tags) => `Version ${tags}.`,
    busiest: (range, when, n) => `${BUSIEST[range]} : ${when}, ${some(n, 'requête')}.`,
    graph: (range, first) => `Requêtes et erreurs par ${EACH[range]}, depuis ${range === 'days' ? 'le ' : ''}${first} jusqu’à maintenant.`, allErrors: (n) => `${some(n, 'erreur')} en tout.`,
    releases: (all) => `Versions : ${all}.`, releaseAt: (tag, when) => `${tag} le ${when}`,
    hand: { hour: 'Minute', day: 'Quart d’heure', days: 'Jour' },
    // The objects
    objects: 'Objets', object: 'Classe', many: 'Combien', held: 'Lignes gardées', calls: 'Appels', read: 'Lignes lues', wrote: 'Lignes écrites',
    census: 'Selon les copies de la nuit. Un compte terminé peut compter pendant 17 jours au plus.', nextNight: 'Les colonnes « Combien » et « Lignes gardées » se remplissent avec la prochaine nuit.',
    noCopy: (names) => `${names.join(' et ')} ${names.length === 1 ? 'n’a' : 'n’ont'} pas de copie de la nuit et personne ne peut donc les compter.`,
    night: (day) => `Nuit du ${day}`, noNight: 'Aucune nuit n’est encore comptée',
    // The files
    files_: 'Fichiers', files: 'Fichiers des membres', copies: 'Copies de la nuit', nextFiles: 'Les fichiers se comptent la nuit. Le compte arrive avec la prochaine nuit.',
    inFiles: (n) => some(n, 'fichier'),
    number: 'Fichiers', weight: 'Poids', purpose: 'Usage', type: 'Type', copyOf: 'Copies par registre', nights: 'Nuit',
    weights: 'Le poids des fichiers des membres et des copies, pour chacune des 90 nuits.',
    purposes: { posts: 'Messages des babillards', letters: 'Lettres', loose: 'Non envoyés ou sur un profil', marks: 'Marques', accounts: 'Copies de comptes', receipts: 'Reçus', other: 'Autres' },
    types: { png: 'PNG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', txt: 'Texte', pdf: 'PDF', zip: 'ZIP', mp3: 'MP3', wav: 'WAV', mp4: 'MP4', other: 'Autre', unread: 'Illisible' },
    grew: (day, a, b, c, d) => `Depuis le ${day}, les fichiers sont passés de ${a} à ${b} et les copies de ${c} à ${d}.`,
    nightly: (files, n, copies, m) => `fichiers des membres ${files} dans ${some(n, 'fichier')}, copies ${copies} dans ${some(m, 'fichier')}`,
  },
  VIEW: { busy: 'Un instant…', again: 'Réessayer' },
};

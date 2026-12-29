// follows: simple, quiet
// The words of MailBox, of a message, of a draft and of a history in French.
import type { Pack } from '../types';

const items = (n: number): string => (n < 2 ? `${n} élément` : `${n} éléments`);

export const mail: Pack['mail'] = {
  ENVELOPE: {
    from: 'De', subject: 'Objet', to: 'À', cc: 'Cc', bcc: 'Cci', untitled: '(sans objet)',
    viewIt: 'Voir', view: (name) => `Voir ${name}`, downloadIt: 'Télécharger', download: (name) => `Télécharger ${name}`,
    noWindow: 'Ce type ne s’ouvre pas dans une fenêtre. Vous pouvez le télécharger.',
  },
  NAMES: {
    found: (field) => `Noms pour « ${field} »`, conference: 'Babillard', remove: (name) => `Retirer ${name}`,
    added: (name) => `Ajout : ${name}.`, removed: (name) => `Retrait : ${name}.`,
    count: (n) => (n < 2 ? `${n} nom. Appuyez sur la flèche du bas pour le choisir.` : `${n} noms. Appuyez sur la flèche du bas pour en choisir un.`),
    nobody: (typed) => `Personne ne s’appelle « ${typed} ». Corrigez le nom ou ouvrez le Répertoire.`,
    several: (typed) => `« ${typed} » peut désigner plusieurs noms. Choisissez-en un dans la liste.`,
    part: (typed, name) => `« ${typed} » est une partie d’un nom. Écrivez ${name} au complet ou choisissez ce nom dans la liste.`,
    offline: (typed) => `« ${typed} » pourra être vérifié quand vous serez en ligne. Votre texte reste ici.`,
    correct: (name) => `Corriger ${name}`,
  },
  COMPOSE: {
    title: 'Nouveau message', titled: (subject) => `Nouveau message • ${subject}`, from: 'De', subject: 'Objet', to: 'À', cc: 'Cc', bcc: 'Cci', file: 'Fichier',
    message: 'Message', more: 'Cc, Cci, priorité', attach: 'Joindre un fichier…', directory: 'Répertoire…', send: 'Envoyer', writeOn: 'Continuer à écrire',
    priority: 'Priorité', priorities: [['normal', 'Normale'], ['urgent', 'Urgente'], ['bulk', 'En nombre']],
    unsent: 'Message non envoyé', waiting: 'En attente des fichiers', wrote: (name, when) => `${name} a écrit, le ${when} :`,
    goneTo: 'Un des noms dans À, Cc ou Cci n’existe plus. Changez les noms, puis envoyez de nouveau.',
    changed: 'Ce brouillon vient d’être modifié sur un autre appareil. Lisez-le, puis envoyez de nouveau.', saved: 'Enregistré', device: 'Gardé sur cet appareil',
    unkept: 'Pas encore enregistré. Laissez cette fenêtre ouverte.',
    noOne: 'Écrivez un nom dans À, puis envoyez.', noText: 'Écrivez un message ou joignez un fichier, puis envoyez.', sending: 'Envoi…', sent: 'Votre message est envoyé.',
    leaves: (when) => `Votre message attend son tour. Il part de lui-même ${when}.`, waitsFiles: 'Le message part de lui-même quand ses fichiers sont arrivés.',
    fileOut: (name) => `Le fichier ${name} n’a pas pu être joint. Le message n’a pas été envoyé. Joignez le fichier de nouveau ou appuyez sur Envoyer.`,
    waits: (there) => (there ? 'Le BBS ne peut pas prendre votre message maintenant. Votre message attend et part de lui-même dès que possible.' :
      'Vous êtes hors ligne. Votre message attend et part de lui-même quand vous êtes en ligne.'),
    returned: (why) => `Ce message n’a pas été envoyé. ${why}`,
    thisOne: 'ce babillard', reader: (name) => `Vous pouvez maintenant lire « ${name} » et vous ne pouvez pas y publier. Votre texte reste ici.`,
    twice: 'Ce brouillon a aussi été modifié sur un autre appareil. Cet autre texte est dans la Boîte aux lettres, dans son propre brouillon.',
    other: 'Ce brouillon a été modifié sur un autre appareil. Vous voyez le dernier texte.',
    gone: 'Ce message a été envoyé ou jeté sur un autre appareil.',
    again: 'Ce message a été envoyé ou jeté sur un autre appareil. Vos derniers mots continuent ici, dans un nouveau brouillon.', leaving: 'Ce message est en train de partir.',
    ask: { title: 'Fermer ce message ?', text: 'Il n’est pas envoyé. Vous pouvez l’envoyer, le garder en brouillon dans la Boîte aux lettres ou le jeter.', send: 'Envoyer', keep: 'Garder', discard: 'Jeter' },
    drop: { title: 'Jeter ce brouillon ?', text: 'Son texte et ses fichiers sont supprimés définitivement.', yes: 'Jeter', no: 'Revenir' },
    kept: 'Le brouillon est dans la Boîte aux lettres.', keptHere: 'Le brouillon est gardé sur cet appareil. Il rejoint le BBS dès que possible.', discarded: 'Le brouillon est jeté.',
    notKept: 'Le BBS ne répond pas et ce navigateur ne garde rien. Copiez votre texte avant de fermer.',
    undone: 'Annulé.', redone: 'Rétabli.', quoted: 'Le message est cité.',
  },
  MAIL: {
    title: 'Boîte aux lettres', trash: 'Corbeille', list: 'Messages', folders: 'Dossiers', columns: { who: 'Nom', size: 'Taille', subject: 'Objet', at: 'Date' }, empty: 'Aucun message.',
    folder: 'Dossier', files: (n) => (n < 2 ? `${n} fichier` : `${n} fichiers`), goneFolder: 'Ce dossier n’existe plus.', trashNote: 'Ce qui est ici peut être restauré pendant 30 jours.',
    to: (names) => (names ? `À : ${names}` : 'À : aucun destinataire'),
    unread: (n) => (n < 2 ? `${n} non lu` : `${n} non lus`), inside: (n) => (n < 2 ? `${n} message` : `${n} messages`), rename: 'Renommer…',
    unsent: 'non envoyé', waiting: 'en attente', returned: 'envoi échoué', urgent: 'urgent', bulk: 'en nombre', here: 'non envoyé, sur cet appareil', leaves: (when) => `part ${when}`,
    message: 'Message', leavesAt: (when) => `Ce message attend son tour. Il part de lui-même ${when}.`,
    made: (name) => `Le dossier « ${name} » est créé.`, renamed: (name) => `Le dossier s’appelle maintenant « ${name} ».`,
    noFolder: 'Vous n’avez pas encore de dossier. Créez-en un d’abord.', openDraft: 'Ce brouillon est ouvert dans sa fenêtre. Fermez-la d’abord.', again: 'Réessayer',
    gone: 'Ce message n’existe plus ou il n’est pas à vous.', inTrash: 'Ce message est dans la Corbeille.', putBack: 'Restaurer', write: 'Nouveau message',
    deleted: (n) => (n < 2 ? 'Mis à la Corbeille. Vous pouvez le restaurer pendant 30 jours.' : `${n} éléments mis à la Corbeille. Vous pouvez les restaurer pendant 30 jours.`),
    restored: 'Restauré.', moved: (to) => `Déplacé vers « ${to} ».`,
    noUnread: 'Aucun message non lu.', markedUnread: 'Marqué comme non lu.', markedRead: 'Marqué comme lu.', later: 'Vous êtes hors ligne. Réessayez quand vous serez en ligne.',
    dropFull: (name, n) => ({ title: `Supprimer « ${name} » et son contenu ?`,
      text: `Ce dossier contient ${items(n)}. Tout va à la Corbeille et vous pouvez le restaurer pendant 30 jours.`, yes: 'Tout supprimer', no: 'Revenir' }),
    dropSure: (name, n) => ({ title: 'Voulez-vous vraiment tout supprimer ?', text: `Le dossier « ${name} » et son contenu (${items(n)}) quittent maintenant votre Boîte aux lettres.`,
      yes: 'Oui, tout supprimer', no: 'Revenir' }),
    moveTitle: 'Déplacer vers un dossier', move: 'Déplacer', cancel: 'Annuler', newFolder: 'Nouveau dossier…', folderTitle: 'Nouveau dossier', folderName: 'Nom', folderIn: 'Dans', create: 'Créer',
    renameTitle: 'Renommer le dossier', renameIt: 'Renommer', noName: 'Écrivez un nom pour le dossier.', taken: 'Vous avez déjà un dossier de ce nom ici. Choisissez un autre nom.',
    room: 'On vous invite à un clavardage privé.', roomOpen: 'Voir l’invitation', answered: { yes: 'Vous avez accepté.', no: 'Vous avez décliné.', maybe: 'Vous avez répondu peut-être.' },
  },
  UNSEND: {
    result: 'Envoi annulé : ce que chaque copie est devenue', gone: 'Reprise', kept: 'Conservée, parce qu’elle est dans un dossier', waiting: 'En train de revenir', person: 'Personne', what: 'Copie',
  },
  HISTORY: {
    title: 'Historique', event: 'Événement', user: 'Personne', date: 'Date', none: 'Il ne s’est encore rien passé.',
    acts: { created: 'Créé', sent: 'Envoyé', delivered: 'Livré', read: 'Lu', downloaded: 'Téléchargé', replied: 'Réponse envoyée', forwarded: 'Transféré', unsent: 'Envoi annulé',
      approved: 'Approuvé', refused: 'Refusé', removed: 'Retiré', restored: 'Restauré' },
  },
};

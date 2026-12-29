// follows: simple
// The words of the copy of the account, of its end and of the receipt, in French.
import { number } from '../../kit/words';
import type { Pack } from '../types';

export const leave: Pack['leave'] = {
  COPY: {
    title: 'Copie de mon compte', head: 'Une copie de votre compte',
    what: 'Un fichier ZIP avec votre profil, vos messages, vos publications, vos lignes de clavardage, vos événements et vos fichiers. '
      + 'Une personne lit index.html et un programme lit data.json.',
    make: 'Faire une copie', again: 'Faire une nouvelle copie', download: 'Télécharger la copie', close: 'Fermer',
    making: 'Le BBS prépare votre copie.', wait: 'Vous pouvez fermer cette fenêtre. Un courriel vous avise quand la copie est prête.',
    ready: 'Votre copie est prête.', made: 'Préparée le', size: 'Taille', until: 'Conservée jusqu’au',
    failed: 'Le BBS n’a pas pu terminer votre copie. Faites-en une nouvelle.',
  },
  RECENT: { text: 'Votre connexion date de plus de 12 heures. Demandez un nouveau lien par courriel, puis revenez ici.', act: 'Demander un nouveau lien' },
  LEAVE: {
    title: 'Supprimer mon compte', head: 'Supprimer votre compte',
    goes: 'Ce qui est effacé immédiatement', stays: 'Ce qui reste',
    gone: ['Votre adresse, votre profil et vos réglages', 'Votre boîte aux lettres, vos brouillons, vos dossiers et vos fichiers',
      'Le texte de vos publications, vos lignes de clavardage et vos événements'],
    kept: ['Les messages privés que d’autres ont reçus, signés « Ancien membre »', 'Un babillard ou un salon que vous avez ouvert, avec le nom que vous lui avez donné',
      'La place d’une publication qui a des réponses, avec la mention « Message retiré par son auteur »',
      'Un reçu avec un numéro et des dates', 'Le journal de l’exploitant et les compteurs contre les abus, avec un numéro ou une empreinte et sans nom',
      'Le numéro de votre compte, sans nom, aux endroits où vous étiez', 'Le numéro d’un signalement, avec sa décision et son motif et sans nom',
      'Un élément mis sous scellé pour la loi, jusqu’à la fin de sa période légale', 'Les copies de sûreté des nuits précédentes, pendant 30 jours au plus'],
    copy: 'Copie de mon compte…', offer: 'Faites d’abord une copie de votre compte si vous voulez garder quelque chose.', cancel: 'Annuler', next: 'Continuer',
    last: 'Cette action est définitive', ask: (name) => `Tapez ${name} pour supprimer ce compte et fermer toutes vos sessions.`, sure: 'Nom du compte', act: 'Supprimer mon compte',
    wrong: (name) => `Ce n’est pas le nom du compte. Tapez ${name}.`, working: 'Suppression de votre compte…', back: 'Revenir',
  },
  RECEIPT: {
    title: 'Reçu', head: (n) => `Reçu ${n}`, keep: 'Gardez ce numéro. Il ouvre de nouveau cette page sans compte.',
    asked: 'Demande', ended: 'Fin du premier passage', still: 'Le BBS visite chaque registre.', again: 'Second passage', done: 'terminé',
    store: 'Registre', removed: 'Effacé', left: 'Encore là', visited: 'Visite', notYet: 'à venir',
    waiting: (places) => `en attente de ${number(places)} ${places < 2 ? 'endroit' : 'endroits'}`,
    some: (removed, left) => `${number(removed)}, encore là : ${number(left)}`,
    stays: 'Ce qui reste', until: 'Conservation',
    none: 'Aucun reçu ne porte ce numéro. Vérifiez le numéro et réessayez.', field: 'Numéro du reçu', open: 'Ouvrir', close: 'Fermer',
    order: (n) => `${number(n)} ${n < 2 ? 'registre' : 'registres'}, dans l’ordre des visites`, total: (n) => `${number(n)} ${n < 2 ? 'élément effacé' : 'éléments effacés'}`,
  },
  STORES: {
    account: 'Votre compte', prints: 'Empreintes de votre adresse', files: 'Vos fichiers', 'letters-files': 'Fichiers de vos messages', conferences: 'Babillards', rooms: 'Salons',
    agent: 'Votre agent connecté', people: 'Boîtes aux lettres des autres', directory: 'Répertoire', words: 'Recherche', desk: 'Signalements', exports: 'Copies de votre compte',
  },
  STAYS: {
    letters: 'Les messages privés que d’autres ont reçus, signés « Ancien membre »', opened: 'Les babillards et les salons que vous avez ouverts, avec le nom que vous leur avez donné',
    'answered-posts': 'La place de vos publications qui ont des réponses, sans texte et sans nom',
    receipt: 'Ce reçu : un numéro, des dates et des nombres',
    log: 'Le journal de l’exploitant, avec un numéro et sans nom', counts: 'Les compteurs contre les abus, avec une empreinte et sans nom',
    barred: 'L’empreinte d’une adresse que l’exploitant a exclue',
    'account-number': 'Le numéro de votre compte, sans nom, aux endroits visités', reports: 'Le numéro d’un signalement, avec sa décision et son motif et sans nom',
    'sealed-for-the-law': 'Un élément mis sous scellé pour la loi', copies: 'Les copies de sûreté des nuits précédentes', 'visit-list': 'La liste des endroits du second passage',
  },
  UNTIL: {
    reader: 'jusqu’à ce que leur destinataire les supprime', 'its-end': 'jusqu’à la fin de chacun', conference: 'jusqu’à la fin du babillard', 'no-end': 'aucune date de fin', 'days-31': '31 jours au plus',
    operator: 'jusqu’à ce que l’exploitant lève l’exclusion',
    'legal-end': 'jusqu’à la fin de sa période légale', 'days-30': '30 jours au plus',
    'second-visit': 'jusqu’à la fin du second passage',
  },
};

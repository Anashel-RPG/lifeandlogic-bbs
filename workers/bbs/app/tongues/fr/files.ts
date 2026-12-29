// follows: simple, quiet
// The words of the files in French.
import type { Pack } from '../types';

export const files: Pack['files'] = {
  TYPE: { png: 'PNG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', txt: 'TXT', pdf: 'PDF', zip: 'ZIP', mp3: 'MP3', wav: 'WAV', mp4: 'MP4' },
  UP: {
    attach: 'Joindre un fichier…', photo: 'Prendre une photo', list: 'Fichiers', stop: 'Arrêter', remove: 'Retirer', view: 'Voir', again: 'Le choisir de nouveau…',
    stopOne: (name) => `Arrêter ${name}`, removeOne: (name) => `Retirer ${name}`,
    viewOne: (name) => `Voir ${name}`, againOne: (name) => `Choisir ${name} de nouveau`,
    progress: (name) => `${name}, en route`,
    some: (sent, all) => `${sent} sur ${all}`,
    waits: 'En attente du réseau', retries: 'Nouvel essai', signedOut: 'En attente de votre connexion',
    ready: (name) => `Fichier joint : ${name}.`, removed: (name) => `Fichier retiré : ${name}.`,
    unreadPhoto: 'Cette photo peut encore dire où et quand elle a été prise, parce que le BBS n’a pas pu lire ce que l’appareil photo y a inscrit. '
      + 'Retirez la photo si vous ne voulez pas partager ces renseignements.',
    empty: 'Ce fichier est vide. Choisissez-en un autre.',
    lost: 'Ce fichier n’est pas arrivé au complet. Choisissez-le de nouveau sur cet appareil pour continuer, ou retirez-le.',
    other: 'C’est un autre fichier. Choisissez celui qui a le même nom et la même taille.',
    broken: 'Ce fichier a changé en route. Retirez-le, puis joignez-le de nouveau.',
    unread: 'Votre appareil n’a pas laissé le BBS lire ce fichier. Choisissez-le de nouveau.',
    type: 'Ce type de fichier n’est pas accepté ici. Utilisez PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV ou MP4. Le nom doit indiquer le même type.',
  },
  LIB: {
    title: 'Bibliothèque de fichiers', file: 'Fichier', by: 'Partagé par', act: 'Action', files: 'Fichiers de cette bibliothèque', unread: 'Non lu', pending: 'en attente d’approbation',
    hint: 'Voyez les médias ici ou ouvrez un fichier de cet appareil.', local: 'Ouvrir un média de l’appareil…', bottom: 'Les médias s’ouvrent dans une visionneuse. Les ZIP se téléchargent directement.',
    add: 'Ajouter un fichier…', view: 'Voir', viewOne: (name) => `Voir ${name}`,
    download: (type) => `Télécharger ${type}`, downloadOne: (name) => `Télécharger ${name}`,
    more: 'Afficher plus de fichiers', all: (n, one) => (one || n === '0' ? `${n} fichier` : `${n} fichiers`), first: (n) => (n === '1' ? 'Premier fichier' : `${n} premiers fichiers`), none: 'Cette bibliothèque n’a pas encore de fichiers.',
    noLibrary: 'Le BBS n’a pas encore de bibliothèque de fichiers.',
    downloads: (n, one) => (one ? '1 téléchargement' : `${n} téléchargements`),
    notMedia: 'Ce fichier ne peut pas s’ouvrir ici. Choisissez une image, un film ou un son.',
    about: 'Description', put: 'Ajouter à la bibliothèque',
    describe: 'Écrivez quelques mots qui disent ce qu’est ce fichier.',
    putSoon: 'Il sera dans la bibliothèque quand il sera arrivé au complet.', adding: 'Ajout à la bibliothèque…',
    offline: 'Vous êtes hors ligne. Il sera dans la bibliothèque quand vous serez de nouveau en ligne.',
    slow: 'Il attend son tour et sera bientôt dans la bibliothèque.',
    added: (name) => `Fichier ajouté à la bibliothèque : ${name}.`,
    approved: (name) => `Fichier approuvé : ${name}.`, sent: (name) => `Fichier envoyé aux téléchargements de votre navigateur : ${name}.`,
  },
  SEE: {
    kinds: { picture: 'Visionneuse d’images', movie: 'Lecteur vidéo', sound: 'Lecteur audio', text: 'Lecteur de texte' },
    file: 'Fichier', download: 'Télécharger', close: 'Fermer', here: 'Ouvert seulement sur cet appareil.', mail: 'Message', conference: 'Babillard', person: 'Profil', draft: 'Brouillon',
    cannot: 'Ce navigateur ne peut pas afficher ce fichier. Vous pouvez quand même en enregistrer une copie.', cannotHere: 'Ce navigateur ne peut pas afficher ce fichier.',
    gone: 'Cet élément n’existe pas ou il ne vous est pas ouvert.',
    play: 'Appuyez sur Lecture pour commencer.', part: (shown) => `Seuls les premiers ${shown} paraissent ici. Téléchargez le fichier pour lire la suite.`, blank: 'Ce fichier ne contient aucun texte.',
  },
};

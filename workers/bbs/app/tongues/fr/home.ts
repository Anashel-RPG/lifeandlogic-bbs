// follows: simple, quiet
// The words of a member's own BBS in French. The board itself is « le BBS principal » where the two stand beside each other.
import { iconPlace } from '../../kit/ground-name';
import type { Pack } from '../types';

const people = (n: number): string => (n < 2 ? `${n} demande` : `${n} demandes`);

export const home: Pack['home'] = {
  THEME_NAMES: { reader: 'Simple', harbour: 'Port', forest: 'Forêt', brick: 'Brique', plum: 'Prune', sand: 'Sable', night: 'Nuit' },
  ART_NAMES: { icon: 'L’icône', harbour: 'Le port' },
  ENTRY_NAMES: { open: 'Tous les membres', ask: 'Les membres qui le demandent', invite: 'Les personnes que vous invitez' },
  ENTRY_MORE: {
    open: 'Ils font le tour et deviennent membres d’un seul clic.', ask: 'Ils voient son nom et vous répondez à chaque demande.', invite: 'Seules les personnes que vous ajoutez savent qu’il existe.',
  },
  DOOR: {
    site: 'ouvre un autre site Web',
    title: 'BBS', unread: 'Non lu', report: 'Signaler', by: (name) => `Géré par ${name}`, loading: 'Ouverture…', again: 'Réessayer',
    enter: 'Entrer', join: 'Devenir membre', look: 'Faire le tour', ask: 'Demander à entrer', back: 'Reprendre ma demande',
    waiting: 'Votre demande est envoyée. La réponse vous ouvrira ce BBS.', joined: (name) => `Vous êtes membre de « ${name} ». Son icône est ${iconPlace()}.`,
    sent: 'Votre demande est envoyée.', taken: 'Votre demande est reprise.', visiting: 'Vous faites le tour. Les membres de ce BBS écrivent ici.', requests: people,
    waits: (n) => `${people(n)} ${n < 2 ? 'attend' : 'attendent'} votre réponse.`, answer: 'Répondre…',
    gone: { NOT_FOUND: 'Ce BBS n’existe plus ou il ne vous est pas ouvert.', CLOSED: 'Ce BBS vous est fermé.' },
  },
  MAKE: {
    title: 'Créer mon BBS', name: 'Nom', about: 'Mot de bienvenue', entry: 'Qui peut entrer', theme: 'Couleurs', art: 'Affiche', icon: 'Icône', pick: 'Choisir…', make: 'Créer', cancel: 'Annuler',
    picture: 'Image', choose: 'Choisir une image…', remove: 'Retirer', type: 'Choisissez une image PNG, JPEG, GIF ou WebP.', cutting: 'Préparation de votre image…', sending: 'Votre image est en route…',
    lost: 'L’image n’est pas arrivée. Choisissez-la de nouveau.',
    noName: 'Donnez-lui un nom.', taken: 'Le BBS principal porte ce nom. Choisissez-en un autre.', yours: 'Votre BBS', made: (name) => `« ${name} » est ouvert. Son icône est ${iconPlace()}.`,
  },
  EDIT: {
    title: (name) => `Personnaliser « ${name} »`, look: 'Apparence', folders: 'Dossiers', members: 'Membres', tabs: 'Parties de ce BBS', save: 'Enregistrer', cancel: 'Annuler', close: 'Fermer',
    saved: 'C’est enregistré.',
    drop: 'Supprimer ce BBS…', loading: 'Lecture…', again: 'Réessayer',
    // Folders
    list: 'Dossiers de ce BBS', none: 'Aucun dossier pour le moment.', fresh: 'Nouveau dossier', one: 'Dossier', inside: 'Dans', first: 'Première fenêtre', add: 'Ajouter le dossier',
    keep: 'Enregistrer le dossier', up: 'Monter', down: 'Descendre',
    remove: 'Retirer…', noName: 'Donnez un nom au dossier.', added: (name) => `Le dossier « ${name} » est ajouté.`, moved: (name) => `Le dossier « ${name} » a changé de place.`,
    removed: (name) => `Le dossier « ${name} » est retiré.`,
    removing: (name) => `Retirer « ${name} » ?`, removeText: 'Ses messages et ses dossiers montent d’un niveau. Rien n’est supprimé.', removeIt: 'Retirer le dossier', stay: 'Le garder',
    shows: 'Contenu', shelves: [['none', 'Ses messages'], ['stories', 'Histoires officielles'], ['ideas', 'Histoires des agents'], ['rewards', 'Récompenses'], ['events', 'Son calendrier']],
    full: 'Ce BBS a tous les dossiers qu’il peut contenir.', deep: 'Les dossiers s’emboîtent sur trois niveaux au plus.', parent: 'Un dossier ne peut pas se contenir lui-même.',
    // Members
    entry: 'Qui peut entrer', requests: 'Demandes', noRequest: 'Personne n’attend de réponse.', yes: 'Laisser entrer', no: 'Refuser', roles: 'Membres et rôles…', invites: 'Inviter…',
    entered: (name) => `${name} fait maintenant partie des membres.`, declined: (name) => `Demande refusée : ${name}.`, late: 'Cette demande a déjà reçu une réponse ou a été reprise.',
    opening: 'L’ouvrir à tous les membres ?',
    openWords: (n) => `Tous les membres pourront alors lire tous ses messages.${n
      ? ` ${people(n)} ${n < 2 ? 'attend' : 'attendent'} une réponse. ${n < 2 ? 'Cette personne entre' : 'Ces personnes entrent'} aussitôt.` : ''}`,
    openIt: 'L’ouvrir',
  },
  COMMUNITY: {
    title: 'Communauté', count: (n) => `${n} BBS`, open: 'Double-cliquez sur un BBS pour l’appeler', none: 'Personne n’a encore créé de BBS. Le premier peut être le vôtre.', fresh: 'Nouveau BBS',
    haveOne: 'Vous avez un BBS', one: (name) => `Chaque membre peut avoir un BBS et le vôtre est « ${name} ».`, close: 'Fermer', openIt: 'L’ouvrir',
    view: 'Affichage', icons: 'Icônes', list: 'Liste', order: 'Trier par',
    orders: [['made', 'Création, plus récents d’abord'], ['members', 'Nombre de membres'], ['at', 'Dernier message'], ['name', 'Nom']],
    name: 'Nom', by: 'Géré par', members: 'Membres', made: 'Création', at: 'Dernier message',
  },
  PICK: { title: 'Choisir une icône', find: 'Chercher', use: 'Utiliser l’icône', cancel: 'Annuler' },
  BOARD: {
    title: 'Personnaliser le BBS principal', head: 'Le BBS principal', under: 'Tout le monde voit ces couleurs et ce mot de bienvenue.', theme: 'Couleurs', words: 'Mot de bienvenue',
    save: 'Enregistrer', cancel: 'Annuler', saved: 'Le BBS principal a ses nouvelles couleurs et son nouveau mot de bienvenue.',
  },
};

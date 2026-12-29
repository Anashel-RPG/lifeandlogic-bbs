// follows: simple, quiet
// The words of the Directory, of a profile and of the blocked people in French.
import type { Pack } from '../types';

export const people: Pack['people'] = {
  DIRECTORY: {
    title: 'Répertoire', name: 'Nom', list: 'Noms', show: 'Afficher', all: 'Tout', people: 'Personnes', online: 'En ligne', conferences: 'Babillards', homes: 'BBS',
    cancel: 'Annuler', select: 'Choisir', openRow: 'Ouvrir',
    among: 'BBS', everybody: 'Tout le BBS principal', nobodyIn: 'Aucun membre de ce BBS ne paraît ici.',
    picked: 'Noms choisis', remove: (name) => `Retirer ${name}`, removed: (name) => `Retrait : ${name}.`,
    looking: 'Recherche…', conference: 'Babillard', home: 'BBS', by: (name) => `par ${name}`, here: 'En ligne', noChat: 'Indisponible', noChatSaid: 'En ligne, non disponible pour clavarder',
    nobody: (typed) => `Personne ne paraît ici sous le nom « ${typed} ».`,
    noConference: (typed) => `Aucun babillard ne porte le nom « ${typed} ».`, noHome: (typed) => `Aucun BBS et aucun auteur de BBS ne porte le nom « ${typed} ».`,
    nothing: (typed) => `Aucun nom ne correspond à « ${typed} ».`,
    noPeople: 'Personne ne paraît ici pour le moment.', noOnline: 'Personne ne se montre en ligne en ce moment.', noConferences: 'Aucun babillard ne vous est encore ouvert.',
    noHomes: 'Aucun membre n’a encore créé de BBS.', empty: 'Aucun nom pour le moment.',
    count: (n, more) => (n === 0 ? 'Aucun nom' : `${n} ${n === 1 ? 'nom' : 'noms'}${more ? ' ou plus' : ''}`), again: 'Réessayer',
  },
  PERSON: {
    title: 'Profil', location: 'Lieu', since: 'Membre depuis', now: 'En ce moment', chat: 'Clavardage', online: 'En ligne', away: 'Pas en ligne', free: 'Disponible', notFree: 'Non disponible',
    picture: (name) => `Image du profil : ${name}`, blocked: 'Blocage en place', write: 'Écrire', invite: 'Inviter…', block: 'Bloquer', unblock: 'Débloquer', report: 'Signaler…',
    edit: 'Modifier mon profil', about: 'À propos',
    gone: 'Cette personne n’est plus membre ou ce profil ne vous est pas ouvert.', close: 'Fermer',
    isBlocked: (name) => `Vous avez bloqué ${name}. Son courrier, ses invitations, ses messages et ses lignes de clavardage vous restent cachés.`,
    isFree: (name) => `Vous avez débloqué ${name}.`,
    areFree: (n) => `Vous avez débloqué ${n} ${n < 2 ? 'personne' : 'personnes'}.`,
  },
  PROFILE: {
    title: 'Mon profil', member: (board) => `Membre · ${board}`, name: 'Nom', location: 'Lieu', about: 'À propos de moi', choose: 'Choisir une image…', take: 'Retirer l’image',
    cancel: 'Annuler', save: 'Enregistrer',
    mine: 'Votre image', saving: 'Enregistrement…', sending: 'Votre image est en route…', saved: 'Votre profil est enregistré.', removed: 'L’image sera retirée à l’enregistrement.',
    empty: 'Écrivez votre nom.', type: 'Choisissez une image PNG, JPEG, GIF ou WebP.', lost: 'L’image n’est pas arrivée. Choisissez-la de nouveau.',
    unsaved: 'Mon profil', unsavedText: 'Vous avez modifié votre profil sans l’enregistrer.', keep: 'Continuer', discard: 'Ne pas enregistrer', again: 'Réessayer',
  },
  BLOCKED: { title: 'Personnes bloquées', list: 'Personnes bloquées', name: 'Nom', since: 'Blocage', none: 'Vous n’avez bloqué personne.', unblock: 'Débloquer', close: 'Fermer' },
  LISTED: { yes: 'Vous paraissez au Répertoire.', no: 'Vous ne paraissez plus au Répertoire.' },
};

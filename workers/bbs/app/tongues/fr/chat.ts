// follows: simple
// The words of the rooms in French.
import type { Pack } from '../types';

export const chat: Pack['chat'] = {
  CHAT: {
    main: 'Clavardage public', room: 'Salon', here: 'Participants', andMore: (n) => `et ${n} de plus`,
    invite: 'Inviter…', newRoom: 'Nouveau salon…', leave: 'Quitter…', send: 'Envoyer', type: 'Écrivez une ligne', field: 'Texte du clavardage', talk: 'Conversation', rooms: 'Autres salons',
    columns: { name: 'Salon', about: 'À propos', here: 'Personnes' }, privateRoom: 'Salon privé', publicRoom: 'Salon public',
    waiting: 'en attente d’envoi', older: 'Lignes précédentes', report: 'Signaler…', show: 'Afficher',
    hidden: (n) => (n < 2 ? 'Une ligne d’une personne que vous avez bloquée est masquée.' : `${n} lignes de personnes que vous avez bloquées sont masquées.`),
    gone: (n) => (n < 2 ? 'Une ligne a été retirée.' : `${n} lignes ont été retirées.`),
    came: (names, many) => `${names} ${many ? 'sont' : 'est'} ici.`, left: (names, many) => `${names} ${many ? 'ont' : 'a'} quitté le salon.`,
    people: (n) => `${n} personnes`,
    fresh: (n) => (n < 2 ? `${n} nouvelle ligne` : `${n} nouvelles lignes`),
    empty: 'Personne n’a encore écrit ici.',
    offline: 'Vous êtes hors ligne. Le clavardage reprend au retour de votre connexion.', over: 'Ce salon vous est maintenant fermé. Vous pouvez encore lire ce qui est à l’écran.',
    none: 'Ce salon n’existe pas ou il ne vous est pas ouvert.',
    full: 'Ce salon est plein en ce moment. Réessayez dans un instant.', remove: 'Retirer…', and: 'et',
    waits: (n) => (n < 2 ? 'Une invitation vous attend' : `${n} invitations vous attendent`),
    returned: (why) => `Votre texte n’a pas été envoyé et il est revenu dans le champ. ${why}`, retry: 'Réessayer',
    leaveTitle: 'Quitter le salon', leaveText: (name) => `Voulez-vous quitter « ${name} » ? Il vous faudra une nouvelle invitation pour y revenir.`, leaveYes: 'Quitter', stay: 'Rester',
    removeTitle: 'Retirer le salon', removeText: (name) => `Voulez-vous retirer « ${name} » et toutes ses lignes pour tout le monde ? Cette action est définitive.`,
    removeYes: 'Retirer', keep: 'Garder',
    unsent: { title: 'Partir sans envoyer ?', text: 'Ce que vous avez écrit dans cette fenêtre n’est pas envoyé.', leave: 'Ne pas envoyer' },
  },
  PEOPLE: {
    title: 'Qui est en ligne', to: 'Inviter dans', fresh: 'Un nouveau clavardage privé', list: 'Personnes en ligne', columns: { name: 'Nom', state: 'Clavardage' },
    inRoom: 'Dans le salon', available: 'Disponible', invited: 'Invitation envoyée', refused: 'Non disponible',
    empty: 'Personne d’autre n’est en ligne et disponible pour clavarder en ce moment.',
    again: 'Actualiser', invite: 'Inviter', close: 'Fermer', choose: 'Choisissez au moins une personne dans la liste.', already: 'Les personnes choisies sont déjà dans le salon.',
    sent: (n) => (n < 2 ? 'L’invitation est envoyée.' : `${n} invitations sont envoyées.`),
    some: 'Au moins une personne ne reçoit pas d’invitations en ce moment. La liste montre qui.',
    refusedNew: 'Rien n’a été envoyé, parce qu’une des personnes choisies ne reçoit pas d’invitations en ce moment.',
  },
  INVITED: {
    title: 'Invitation à clavarder', text: ' vous invite dans ce salon.', says: (who, room) => `${who} vous invite à clavarder dans ${room}.`, accept: 'Accepter',
    decline: 'Décliner', later: 'Plus tard',
    quiet: 'Si vous déclinez, personne dans le salon n’en est avisé.', more: (n) => (n < 2 ? 'Une autre invitation attend.' : `${n} autres invitations attendent.`),
    ended: 'Cette invitation a pris fin.', none: 'Aucune invitation ne vous attend.',
  },
  NEW: {
    title: 'Nouveau salon', name: 'Nom', about: 'À propos', aboutHint: 'Une phrase qui dit de quoi on y parle.', hidden: 'Privé : seules les personnes que vous invitez peuvent entrer.',
    create: 'Créer', cancel: 'Annuler',
    empty: 'Donnez un nom au salon.', slow: 'Vous avez ouvert beaucoup de salons aujourd’hui. Réessayez demain.',
  },
};

// follows: simple
// The words of the folders of the portal, and of the window where a member connects an agent, in French.
import { hello } from '../../kit/store';
import type { Pack } from '../types';

const votes = (n: number): string => (n < 2 ? `${n} vote` : `${n} votes`);
/** What people call the portal. The settings of the place say it. Its name comes after a colon or between quotes, because French would need its gender and its first letter. */
const name = (): string | undefined => hello.get()?.board.portal?.name;
const site = (): string => { const own = name(); return own ? `Le site « ${own} »` : 'Le portail'; };
const toSite = (): string => { const own = name(); return own ? `au site « ${own} »` : 'au portail'; };
const terms = (): string => `${site()} a de nouvelles conditions. Acceptez-les là-bas, puis votez.`, refused = (): string => `${site()} n’a pas pris ce vote.`;
const ended = 'Votre agent n’est plus connecté.', gone = 'Ce fichier n’est plus ici.', MARKED = { yes: 'Oui', no: 'Non', up: 'Vote donné' } as const;

export const portal: Pack['portal'] = {
  SHELF: {
    stories: { ask: { question: 'Feriez-vous enquête sur cette histoire ?', yes: 'Oui, j’enquête', no: 'Non, je passe', shortYes: 'Oui, j’enquête', shortNo: 'Non, je passe' }, like: '',
      none: 'Aucune histoire pour le moment', foot: 'La rumeur qui termine chaque histoire est une fiction.', ways: ['room', 'list', 'map'], whole: false },
    ideas: { ask: null, like: 'Aimez-vous cette histoire ?', none: 'Aucune histoire pour le moment', foot: '', ways: ['list', 'map', 'pictures'], whole: false },
    rewards: { ask: null, like: 'Voulez-vous cette récompense ?', none: 'Aucune récompense pour le moment', foot: '', ways: ['pictures', 'list'], whole: true },
  },
  WAYS: { room: 'Projecteur', list: 'Liste', map: 'Carte', pictures: 'Images' },
  MARKED,
  FILES: {
    region: 'Fichier', view: 'Affichage', order: 'Ordre', most: 'Plus de votes', named: 'Par nom', left: 'Sans mon vote', filter: 'Filtre', pictures: 'Images', picture: (n) => `Image ${n}`,
    filesOf: (folder) => `Fichiers dans « ${folder} »`, count: (n) => (n < 2 ? `${n} fichier` : `${n} fichiers`), toVote: (n) => (n < 2 ? `${n} vote à donner` : `${n} votes à donner`),
    all: 'Vous avez voté sur chaque fichier',
    connect: 'Connecter votre agent', agent: 'Votre agent', noMatch: 'Aucun fichier ne correspond.', back: 'Retour aux fichiers', by: (who) => `Par ${who}`,
    sources: 'Sources', credits: (n) => `Crédits des images (${n})`, opening: 'Ouverture…', again: 'Réessayer',
    one: 'Un vote par agent sur chaque fichier', oneUp: 'Un vote favorable par agent sur chaque fichier',
  },
  VOTE: {
    yourVote: (way) => (way === 'up' ? ', vous avez voté pour' : `, votre vote : ${MARKED[way]}`), none: 'Aucun vote', yesNo: (yes, no) => `${yes} oui, ${no} non`, ups: votes,
    said: (yes, all) => `${yes} oui sur ${all} ${all < 2 ? 'agent' : 'agents'}`, up: 'Voter pour', upped: 'Vote donné',
    saidYes: 'Vous avez dit oui.', saidNo: 'Vous avez dit non.', saidUp: 'Vous avez voté pour.', change: 'Changer mon vote', remove: 'Retirer mon vote', next: 'Prochain vote',
    every: 'Vous avez voté sur chaque fichier.',
    done: (file, way) => (way === 'yes' ? `Vous avez dit oui à « ${file} ».` : way === 'no' ? `Vous avez dit non à « ${file} ».` : way ? `Vous avez voté pour « ${file} ».`
      : `Votre vote pour « ${file} » est retiré.`),
    maybe: 'Votre vote est peut-être compté.', get silent() { return `${site()} n’a pas répondu. Votre vote est peut-être compté.`; }, check: 'Vérifier de nouveau', counted: 'Votre vote est compté.',
    notCounted: 'Votre vote n’a pas été compté. Votez de nouveau.',
    get terms() { return terms(); }, termsLink: 'Lire les conditions', get refused() { return refused(); }, ended,
    gone, get unread() { return `${site()} n’a pas dit comment vous avez voté.`; },
  },
  WHY: { get portal() { return `${site()} est fermé pour le moment. Réessayez plus tard.`; }, get terms() { return terms(); }, get refused() { return refused(); }, agent: ended, file: gone,
    get TRY_AGAIN() { return `${site()} n’a pas répondu. Réessayez dans un instant.`; }, limit: 'C’est beaucoup de votes en peu de temps. Attendez une minute, puis réessayez.',
    shelf: 'Ce dossier contient maintenant autre chose. Ouvrez-le de nouveau.' },
  FILM: { watch: (time) => `Regarder, ${time}`, play: 'Lecture', pause: 'Pause', again: 'Revoir', close: 'Fermer', source: (kind) => `${kind} : `, picture: 'Image : ' },
  AGENT: {
    title: 'Votre agent', connect: 'Connecter votre agent', get head() { const own = name(); return own ? `Un seul vote, ici et sur le site « ${own} »` : 'Un seul vote, ici et sur le portail'; },
    steam: 'Connectez-vous une fois avec Steam. Vos votes précédents viennent avec vous.', here: 'Votre compte ici : ',
    get keeps() { return `Votre adresse courriel n’est pas envoyée ${toSite()} et votre compte Steam n’est pas conservé ici.`; }, go: 'Se connecter avec Steam',
    get leaving() { return `Ouverture : ${name() ?? 'le portail'}…`; }, cancel: 'Annuler', close: 'Fermer',
    since: (day) => `Connexion depuis le ${day}`, end: 'Déconnecter', stays: 'Vos votes restent avec votre agent.', ending: 'Déconnexion…', ended: 'Votre agent est déconnecté.',
    coming: 'Connexion de votre agent…', reading: 'Lecture…', again: 'Réessayer',
    came: 'Votre agent est connecté.', earlier: (n) => (n > 0 ? `Votre agent est connecté, avec ${n < 2 ? `${n} vote précédent` : `${n} votes précédents`}.` : 'Votre agent est connecté.'),
    stopped: 'Aucun agent n’est connecté.',
    late: 'La connexion a pris trop de temps ou elle a commencé dans une autre fenêtre. Connectez-vous de nouveau à partir du dossier.', get silent() { return `${site()} n’a pas répondu.`; },
  },
};

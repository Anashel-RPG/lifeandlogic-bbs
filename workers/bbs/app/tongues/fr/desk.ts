// follows: simple, quiet
// The words of the Desktop, Settings, the icons, Offline and Help in French.
import type { Pack } from '../types';

export const desk: Pack['desk'] = {
  LOOK_NAMES: { stripes: 'Rayures', office: 'Bureautique', early: 'Premiers jours' },
  SET_NAMES: { workshop: 'Atelier', enamel: 'Émail', deepspace: 'Espace lointain', sodapop: 'Boisson gazeuse', commands: 'Commandes' },
  THING_NAMES: {
    mail: 'Boîte aux lettres', board: 'Babillards', community: 'Communauté', news: 'Nouvelles', directory: 'Répertoire', files: 'Bibliothèque de fichiers', chat: 'Clavardage public',
    calendar: 'Calendrier', search: 'Chercher',
    session: 'État de la session', support: 'Soutien', help: 'Aide', desktop: 'Accueil', 'make-home': 'Créer mon BBS',
  },
  SAY: {
    // The home screen, and the Desktop behind the windows
    homeIcons: 'Icônes de l’accueil', objects: 'Icônes de votre Bureau', news: 'Annonces', noneHere: 'Il n’y a pas encore d’annonce ici.',
    page: (page, last) => `Page ${page} de ${last}`, previousIcons: 'Icônes précédentes', nextIcons: 'Plus d’icônes',
    moving: (name) => `Déplacement : ${name}. Utilisez les touches fléchées ou appuyez sur une case, puis sur Entrée. Échap remet l’icône à sa place.`,
    square: (col, row) => `Colonne ${col}, ligne ${row}`,
    placed: (name) => `Nouvelle place enregistrée : ${name}.`, unmoved: (name) => `Retour à sa place : ${name}.`,
    first: 'Vos icônes ont repris leur première place pour cette taille d’écran.',
    who: 'Nom', size: 'Taille', subject: 'Objet', at: 'Date',
    heldFiles: (n, one, more) => (more ? `${n}+ fichiers` : one ? '1 fichier' : n === '0' ? '0 fichier' : `${n} fichiers`), heldFolders: (n) => (n < 2 ? `${n} dossier` : `${n} dossiers`),
    heldIcons: (n) => (n < 2 ? `${n} icône` : `${n} icônes`),
    loading: 'Lecture de la liste…', again: 'Réessayer', noNews: 'Les nouvelles ne sont pas encore disponibles.', noPosts: 'Les nouvelles ne sont pas arrivées.',
    visiting: 'Vous êtes en visite. Les babillards ouverts, Nouvelles, Chercher, Réglages et Aide sont ouverts à tout le monde. Le reste demande un compte.',
    signIn: 'Se connecter', needs: 'demande un compte', away: 'ouvre un autre site Web',
    files: (n) => (n < 2 ? `${n} pièce jointe` : `${n} pièces jointes`),
    added: (name) => `Raccourci ajouté à votre Bureau : ${name}.`,
    already: (name) => `Ce raccourci est déjà sur votre Bureau : ${name}.`,
    removed: (names) => `Raccourci retiré de votre Bureau : ${names}. L’original est resté à sa place.`,
    noShortcut: { NOT_FOUND: 'Cet élément n’existe plus ou il ne vous est pas ouvert.', full: 'Vous avez autant de raccourcis que le BBS peut en garder. Retirez-en un, puis réessayez.' },
    notSaved: { TRY_AGAIN: 'Le BBS n’a pas pu enregistrer ce changement. Réessayez dans un instant.',
      OFFLINE: 'Vous êtes hors ligne et ce changement n’a pas été enregistré. Réessayez au retour de la connexion.' },

    // Bulletin Boards
    board: 'Babillards', kind: 'Babillard', top: 'Babillards et salons', openOne: 'Ouvrez un babillard pour lire ses messages',
    private: 'privé', here: (n) => (n < 2 ? `${n} personne ici` : `${n} personnes ici`), noBoard: 'La liste des babillards n’est pas arrivée.',

    iconGone: (name) => `Retirer « ${name} » de votre Bureau ?`, iconText: 'Vous restez membre de ce BBS et vous pouvez remettre son icône. Vous pouvez aussi quitter le BBS.',
    iconOnly: 'Retirer l’icône', leaveToo: 'Quitter ce BBS',

    // Settings
    settings: 'Réglages', boardSettings: 'Réglages du BBS', thisDevice: 'Cet appareil',
    icons: 'Icônes', look: 'Apparence', remember: 'Retenir la taille et la place des fenêtres', single: 'Ouvrir les icônes et les lignes d’un seul clic',
    autoplay: 'Lancer le son et la vidéo à l’ouverture', ownLook: 'Garder mes couleurs dans chaque BBS',
    deskIcons: 'Changer les icônes…', restore: 'Replacer les fenêtres', more: 'Autres réglages…', back: 'Retour', cancel: 'Annuler', save: 'Enregistrer', saved: 'Vos réglages sont enregistrés.',
    saving: 'Enregistrement…',
    unsaved: 'Les choix que vous avez changés dans cette fenêtre ne sont pas enregistrés.',
    lang: 'Langue', langHint: 'Pour les fenêtres, vos lettres et les dates. Le BBS s’ouvre de nouveau dans la langue que vous choisissez.', textSize: 'Taille du texte',
    zone: 'Fuseau horaire', ownZone: 'Le fuseau de cet appareil',
    sound: 'Jouer un son à l’arrivée d’un message', listed: 'Me mettre au Répertoire',
    online: 'Montrer quand je suis en ligne', chat: 'Laisser les membres m’inviter à un clavardage privé (demande « Montrer quand je suis en ligne »)',
    copyOf: 'Copie de mon compte…', leave: 'Supprimer mon compte…', visitor: 'L’apparence et les icônes restent sur cet appareil. Avec un compte, vos réglages vous suivent sur chaque ordinateur.',

    // Customize This Icon
    change: 'Personnaliser cette icône', item: 'Icône', find: 'Chercher', hint: 'Nom ou catégorie', drawings: 'Dessins', nothing: 'Rien ne correspond à cette recherche.',
    pages: (count, page, last) => `${count} ${count < 2 ? 'icône' : 'icônes'} · Page ${page} de ${last}`,
    previous: 'Précédent', next: 'Suivant', original: 'D’origine', use: 'Utiliser l’icône',
    updated: (name, drawing) => `Icône changée : ${name} · ${drawing}`,

    // Offline
    offline: 'Hors ligne', connection: 'Connexion', isOnline: 'En ligne', isOffline: 'Hors ligne', noAnswer: 'Hors ligne. Le BBS ne répond pas.', byChoice: 'Hors ligne, selon votre choix',
    waiting: (n) => (n < 2 ? `${n} message en attente` : `${n} messages en attente`),
    explain: 'Les réponses écrites hors ligne attendent ici la prochaine connexion.',
    work: 'Travailler hors ligne', connect: 'Se connecter et envoyer', check: 'Essayer la connexion',
    queue: 'Messages en attente', to: 'À', state: 'État', noTitle: '(sans objet)', openIt: 'Ouvrir le message',
    states: { waiting: 'En attente', leaving: 'En partance', returned: 'Revenu' },
    returned: 'Un message qui revient s’ouvre comme un brouillon, avec tout son texte. Modifiez-le et envoyez-le de nouveau, ou jetez-le.',
    stillOff: 'Le BBS ne répond toujours pas. Vos messages attendent ici.',

    // Help
    help: 'Aide', keys: 'Touches', keysText: 'Appuyez sur une de ces lettres quand vous n’écrivez pas. Une liste trouve aussi une ligne par sa première lettre et la ligne passe en premier.',
    lists: 'Dans une liste, les touches fléchées déplacent, la barre d’espace choisit et Entrée ouvre. Tab passe à la commande suivante. '
      + 'Échap ferme un menu ou une fenêtre et vous ramène où vous étiez.',
    letters: 'Raccourcis d’une lettre', key: 'Touche', act: 'Ce qu’elle fait',
  },
};

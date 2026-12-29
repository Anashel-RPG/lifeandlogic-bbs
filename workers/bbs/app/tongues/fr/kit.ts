// follows: simple, quiet
// The words that every window shares, in French, and the few phrases that the board itself sends in English.
import type { Pack } from '../types';

const slow = 'C’est beaucoup en peu de temps. Attendez une minute, puis réessayez.';
const changed = 'Cet élément a été modifié sur un autre écran. Ouvrez-le de nouveau pour voir la nouvelle version.';

export const kit: Pack['kit'] = {
  REASONS: {
    taken: 'Ce nom est déjà pris. Choisissez-en un autre.',
    letters: 'Utilisez les lettres d’un seul alphabet, des chiffres, des espaces, des points, des traits d’union et des apostrophes.',
    short: 'C’est trop court. Écrivez-en un peu plus.',
    kept: 'Ce nom est réservé au BBS. Choisissez-en un autre.',
    full: 'Il n’y a plus de place ici. Réessayez plus tard.',
    slow,
    old: 'Cet élément a été modifié depuis que vous l’avez ouvert. Ouvrez-le de nouveau pour voir la nouvelle version.',
    closed: 'C’est fermé pour le moment.',
    reader: 'Vous pouvez lire ici. Vous ne pouvez pas publier.',
    suspended: 'Votre compte est suspendu. La fenêtre qui s’est ouverte dit pourquoi.',
    type: 'Ce type de fichier n’est pas accepté ici. Utilisez PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV ou MP4.',
    size: 'Ce fichier est trop gros. Un fichier peut avoir jusqu’à 25 Mo.',
    room: 'Votre espace de stockage est plein. Supprimez quelques fichiers, puis réessayez.',
    who: 'Personne ne porte ce nom. Vérifiez les noms dans À, Cc et Cci.',
    choose: 'Plusieurs personnes ont un nom semblable. Choisissez la bonne.',
    empty: 'Il manque quelque chose. Remplissez le champ vide.',
    sure: 'Veuillez d’abord confirmer.',
    changed,
    byChoice: 'Vous avez choisi de travailler hors ligne. Reconnectez-vous dans la fenêtre Hors ligne, puis réessayez.',
  },
  WORDS: {
    BAD_REQUEST: 'Le BBS n’a pas pu lire cette demande. Vérifiez ce que vous avez écrit et réessayez.',
    SIGN_IN: 'Votre session est fermée. Connectez-vous pour continuer.',
    CLOSED: 'Vous n’avez pas le droit de faire cette action.',
    NOT_FOUND: 'Cet élément n’existe pas ou il ne vous est pas ouvert.',
    CHANGED: changed,
    TOO_LARGE: 'C’est trop long. Raccourcissez-le et réessayez.',
    WAIT: slow,
    TRY_AGAIN: 'Le BBS n’a pas pu faire cette action. Réessayez dans un instant.',
    OFFLINE: 'Vous êtes hors ligne. Vérifiez votre connexion et réessayez.',
    TIMEOUT: 'Le BBS n’a pas répondu à temps. Réessayez.',
    NOT_SENT: 'L’envoi n’a pas eu lieu. Votre texte est encore ici. Modifiez-le un peu ou réessayez plus tard.',
  },
  LISTS: { unread: (n) => (n < 2 ? `${n} non lu` : `${n} non lus`), isUnread: 'Non lu', none: 'Il n’y a encore rien ici.', state: 'État', commands: 'Commandes' },
  ASK: {
    away: 'Ouvrir un autre site Web ?', awayText: (name, host) => `${name} est sur ${host}. Le site s’ouvre dans une nouvelle page et le BBS reste ici.`, no: 'Non', yes: 'Oui',
    unsaved: { title: 'Partir sans enregistrer ?', text: 'Ce que vous avez écrit dans cette fenêtre n’est pas enregistré.', leave: 'Ne pas enregistrer', stay: 'Revenir' },
  },
  NET: { chosen: 'Vous travaillez hors ligne.', joined: 'La connexion est établie.', back: 'Vous êtes de nouveau en ligne.', cut: 'Vous êtes hors ligne. Ce que vous écrivez attend ici.' },
  PLACE: { phone: 'dans Babillards', desk: 'sur votre Bureau' },
  SENT: {
    'Former member': 'Ancien membre',
    'Message removed by its author': 'Message retiré par son auteur', 'Message removed by a moderator': 'Message retiré par un modérateur',
    'Message removed by the operator': 'Message retiré par l’exploitant',
    'Message closed after a report': 'Message fermé à la suite d’un signalement',
    'A computer': 'Un ordinateur', 'A phone': 'Un téléphone', 'A tablet': 'Une tablette',
    // The acts of the operator's log
    'closed with no action': 'fermé sans action', removed: 'retiré', 'opened again': 'ouvert de nouveau', folded: 'replié', suspended: 'suspendu', barred: 'exclu', sealed: 'mis sous scellé',
    'gave the item back after a mistaken report': 'a rendu l’élément après un signalement fait par erreur', 'read a reported letter': 'a lu une lettre signalée',
    'read a reported post': 'a lu un message signalé',
    'read a reported line': 'a lu une ligne signalée', 'opened a file of a reported letter': 'a ouvert un fichier d’une lettre signalée',
    'opened a file of a reported post': 'a ouvert un fichier d’un message signalé',
    'sealed with another case': 'mis sous scellé avec un autre dossier', 'folded after reports': 'replié à la suite de signalements', 'police notified': 'police avisée',
    'gave the sealed copy': 'a remis la copie scellée',
    'destroyed the sealed item': 'a détruit l’élément sous scellé', restored: 'restauré', 'erased the account': 'a supprimé le compte',
    'gave the receipt of the deletion': 'a remis le reçu de la suppression',
    'sent a notice': 'a envoyé un avis', 'changed the settings': 'a changé les réglages', 'No reason was asked for.': 'Aucun motif n’a été demandé.',
    'To decide on the report.': 'Pour décider du signalement.', 'The legal time is over.': 'La période légale est terminée.',
  },
};

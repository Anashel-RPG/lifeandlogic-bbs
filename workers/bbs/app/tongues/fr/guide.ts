// follows: simple
// The words around the User Guide in French. The pages of the guide itself are in English.
import type { Pack } from '../types';

export const guide: Pack['guide'] = {
  GUIDE: {
    pdf: 'Télécharger le PDF', opening: 'Ouverture du Guide d’utilisation… ', failed: 'Le guide n’a pas pu s’ouvrir. Réessayez ou enregistrez une copie. ',
    back: 'Page précédente', next: 'Page suivante', contents: 'Table des matières', contentsShort: 'Matières', index: 'Index', cover: 'Page de titre', goTo: 'Aller à la page',
    title: 'Guide d’utilisation',
    return: 'Revenir à la page', close: 'Fermer', at: (n, all, title) => `${n} de ${all} · ${title}`,
  },
};

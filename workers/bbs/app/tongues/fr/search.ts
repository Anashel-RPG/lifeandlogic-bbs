// follows: simple
// The sentences of the search in French.
import type { Pack } from '../types';

export const search: Pack['search'] = {
  SAY: {
    find: 'Chercher', results: 'Résultats de la recherche',
    word: 'Mots à chercher', where: 'Chercher dans',
    about: 'La recherche porte sur l’objet, le texte, et les noms et descriptions des fichiers. Les accents et les majuscules ne comptent pas.',
    aboutVisitor: 'La recherche porte sur les babillards ouverts aux visiteurs. Connectez-vous pour chercher dans votre courrier et dans les autres babillards.',
    cancel: 'Annuler', search: 'Chercher',
    noWord: 'Écrivez un mot à chercher.',
    all: 'Partout', mail: 'Ma Boîte aux lettres', conferences: 'Babillards', files: 'Fichiers',
    here: (name) => `« ${name} » et les babillards qu’il contient`,
    name: 'Nom', location: 'Endroit', subject: 'Objet', date: 'Date',
    nothing: 'Aucun message trouvé. Vérifiez le mot ou cherchez à un autre endroit.',
    waiting: 'Recherche…',
    first: (n) => `Voici les ${n} résultats les plus récents. Ajoutez un mot pour en trouver moins.`,
    late: 'Une partie du BBS n’a pas répondu à temps et il peut manquer des résultats. Cherchez de nouveau dans un instant.',
    count: (n) => (n === 0 ? 'Rien n’a été trouvé.' : n === 1 ? '1 résultat.' : `${n} résultats.`),
    previous: 'Résultat précédent', next: 'Résultat suivant',
    at: (i, n, place) => `${i} de ${n} · ${place}`,
    file: 'Fichier',
  },
};

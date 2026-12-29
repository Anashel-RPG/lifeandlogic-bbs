// follows: simple, quiet
// The words of Session Status in French.
import type { Pack } from '../types';

export const sign: Pack['sign'] = {
  SESSION: {
    title: 'État de la session', table: 'Votre session', heads: ['Session', 'État'],
    account: 'Compte', connection: 'Connexion', here: 'Temps dans cet onglet', waiting: 'Messages en attente', unread: 'Messages non lus', storage: 'Stockage',
    online: 'En ligne', offline: 'Hors ligne', chosen: 'Travail hors ligne', time: (minutes, seconds) => `${minutes} min ${seconds} s`,
    used: (used, most) => `${used} sur ${most}`,
    list: 'Appareils où votre session est ouverte', columns: ['Appareil', 'Connexion', 'Dernière visite'], thisOne: 'cet appareil', ends: (when) => `fin le ${when}`,
    end: 'Fermer la session', endOthers: 'Fermer les autres', close: 'Fermer', since: (at) => `Connexion le ${at}`,
    ended: 'La session est fermée.', endedOthers: 'Toutes vos autres sessions sont fermées.',
  },
};

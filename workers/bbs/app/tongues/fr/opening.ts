// follows: simple, setting
// Help, and what an empty list says, in French.
import { link, text } from '../../../src/words/say';
import type { Pack } from '../types';

export const opening: Pack['opening'] = {
  EMPTY: {
    conference: { says: 'Personne n’a encore écrit ici. Le premier message peut être le vôtre.', act: 'Écrire le premier message', go: 'compose' },
    readOnlyConference: { says: 'Personne n’a encore écrit ici. Vous pourrez lire ce babillard à l’arrivée de son premier message.', act: 'Ouvrir Babillards', go: 'board' },
    conferences: { says: 'Il n’y a pas encore de babillard ici.', act: 'Créer un babillard', go: 'new-conference' },
    reports: { says: 'Vous n’avez fait aucun signalement. La réponse à un signalement paraît ici.', act: 'Lire l’Aide', go: 'help' },
    cases: { says: 'Aucun signalement ne vous attend.', act: 'Ouvrir le journal', go: 'log' },
    pending: { says: 'Aucun message n’attend d’approbation.', act: 'Ouvrir la console', go: 'console' },
    log: { says: 'Le journal est vide. Chaque geste d’un exploitant s’inscrit ici avec son motif.', act: 'Ouvrir la console', go: 'console' },
    members: { says: 'Aucun membre ne correspond à ces mots.', act: 'Ouvrir la console', go: 'console' },
  },
  HELP: {
    title: 'Aide',
    parts: [
      { id: 'what', title: 'Présentation du BBS', blocks: [
        text('{board} est un lieu où l’on lit, écrit et discute avec d’autres personnes, à la façon des babillards des années 1990.',
          'L’Accueil contient les icônes du BBS et chaque icône ouvre une fenêtre.',
          'Vous pouvez déplacer une fenêtre par sa barre de titre et changer sa taille par son coin. À votre prochaine visite, vos fenêtres seront là où vous les avez laissées.'),
      ] },
      { id: 'read', title: 'Comment lire', blocks: [
        text('Ouvrez Babillards et choisissez un sujet.',
          'Pour une conversation dans votre langue, ouvrez Language Rooms et choisissez un drapeau. Pour obtenir de l’aide avec le BBS, choisissez Soutien à l’Accueil.',
          'Chaque discussion montre son premier message et ses trois réponses les plus récentes. La ligne « Voir tout l’historique » amène les plus anciennes.',
          'Dans une fenêtre large, le message que vous choisissez s’ouvre à côté de la liste, au-dessus des messages auxquels il répond.',
          'Tapez un nom ou un objet dans Filtre pour voir les messages d’une personne ou d’une discussion.',
          'Les annonces, au bas d’un babillard, viennent de l’exploitant du BBS. Celles d’un BBS de membre viennent de la personne qui le gère. Choisissez une annonce pour la lire.',
          'Un drapeau marque ce que vous n’avez pas encore lu.',
          'Choisissez « Prochain non lu » pour passer d’un nouveau message au suivant et « Marquer comme non lu » pour garder un message pour plus tard.',
          'Historique montre quand un message a été envoyé et ce qui lui est arrivé depuis.'),
      ] },
      { id: 'post', title: 'Comment publier', blocks: [
        text('Ouvrez un babillard et choisissez « Nouveau message » pour commencer une discussion. Pour répondre à un message, choisissez-le, puis choisissez Répondre.',
          'Vous pouvez répondre à la personne seule, au babillard ou à tout le monde.',
          'Ce que vous écrivez s’enregistre comme brouillon à mesure que vous tapez et vous pouvez le terminer plus tard sur un autre ordinateur.',
          'Un message à une personne va dans sa Boîte aux lettres et reste hors des babillards.'),
      ] },
      { id: 'chat', title: 'Comment clavarder', blocks: [
        text('Ouvrez Clavardage public pour discuter avec les personnes présentes.',
          'Vous pouvez aussi inviter une personne à un clavardage privé et elle est libre d’accepter ou de décliner.',
          'Cette personne doit montrer quand elle est en ligne et laisser les membres l’inviter.',
          'Ces deux choix sont dans Réglages.'),
      ] },
      { id: 'find', title: 'Comment trouver quelque chose', blocks: [
        text('Choisissez Chercher pour fouiller les messages et les babillards que vous pouvez ouvrir.',
          'La recherche ignore les adresses courriel. Un message qui en contient une se trouve par ses autres mots.',
          'Le Répertoire contient les membres qui ont choisi d’y être et les BBS des membres.',
          'La Bibliothèque de fichiers contient les fichiers que les membres ont partagés.'),
      ] },
      { id: 'keep', title: 'Comment garder quelque chose', blocks: [
        text('Faites glisser un babillard vers le Bureau ou choisissez « Ajouter au Bureau » pour créer un raccourci.',
          'Son icône se place sur le fond, derrière les fenêtres, et reste dans la case où vous la déposez.',
          'Le BBS retient vos places pour chaque taille d’écran et « Replacer les icônes » les aligne de nouveau.',
          'Votre Boîte aux lettres peut avoir des dossiers et un dossier peut en contenir d’autres.',
          'Ce que vous supprimez va à la Corbeille et vous pouvez l’y restaurer pendant 30 jours.',
          'Vous pouvez télécharger une copie de tout votre compte dans Réglages.'),
      ] },
      { id: 'own', title: 'Comment avoir votre propre BBS', blocks: [
        text('Choisissez « Créer mon BBS » dans le menu Fichier ou appuyez sur le fond avec le bouton droit.',
          'Vous lui donnez un nom, un mot de bienvenue, une icône et ses couleurs. Chaque membre peut en avoir un.',
          'Vous choisissez qui peut entrer : tous les membres, les membres qui le demandent ou les personnes que vous invitez.',
          '« Personnaliser mon BBS » sert à créer ses dossiers, à répondre aux demandes et à changer son apparence.',
          'Une image que vous y choisissez remplit son accueil, avec votre mot de bienvenue et le bouton Entrer au milieu.',
          '« Nouvelle annonce », dans le menu Babillards, écrit à toutes les personnes qui s’y trouvent et la plus récente paraît dans l’accueil.',
          'Communauté montre le BBS de chaque membre et l’icône de chaque BBS dont vous devenez membre se place sur votre fond.',
          'Quand vous retirez cette icône, une fenêtre vous demande si vous voulez aussi quitter ce BBS.'),
      ] },
      { id: 'safe', title: 'Que faire en cas de problème', blocks: [
        text('Chaque message, ligne de clavardage, fichier et profil a la commande Signaler.',
          'Vous recevez un numéro, puis la réponse de l’exploitant dans Signalements.',
          'Vous pouvez aussi bloquer une personne. Ses messages et ses invitations ne vous parviennent plus.',
          'La personne n’en est pas avisée.'),
      ] },
      { id: 'leave', title: 'Comment partir', blocks: [
        text('Choisissez « Se déconnecter » pour terminer votre visite sur cet ordinateur.',
          '« État de la session » montre les autres appareils où votre session est ouverte et peut fermer ces sessions.',
          'Vous pouvez supprimer votre compte dans Réglages et le BBS vous en offre d’abord une copie.'),
        link('Conditions et règles', '/terms'), link('Confidentialité', '/privacy'), link('Nous écrire', '{contact}'),
      ] },
    ],
  },
};

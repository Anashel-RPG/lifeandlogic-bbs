// follows: simple, quiet
// The words of the Calendar in French.
import type { Pack } from '../types';

const wrongTitle = 'Donnez un titre à l’événement.', wrongDay = 'Choisissez un jour.', wrongStarts = 'Choisissez l’heure du début.';
const gone = 'Cet événement a été annulé ou il ne vous est plus ouvert.';
const events = (n: number): string => (n < 2 ? `${n} événement` : `${n} événements`);

export const dates: Pack['dates'] = {
  W: {
    calendar: 'Calendrier', titled: (month) => `Calendrier • ${month}`, of: (name, month) => `${name} • ${month}`, week: 'Semaine', day: 'Jour', month: 'Mois', scales: 'Jour, semaine ou mois',
    time: 'Heure', noon: 'Midi',
    wholeDay: 'Toute la journée',
    theirTime: (place) => `Heure (${place})`, foot: 'Choisissez un événement pour voir ses détails', shown: 'Appuyez de nouveau sur l’événement pour fermer ses détails',
    today: 'Aujourd’hui', before: { day: 'Jour précédent', week: 'Semaine précédente', month: 'Mois précédent' }, after: { day: 'Jour suivant', week: 'Semaine suivante', month: 'Mois suivant' },
    add: 'Nouvel événement', open: 'Ouvrir',
    nothing: 'Rien n’est prévu.', hint: 'Choisissez un événement pour voir son heure, son lieu, son auteur et sa note.', held: (n) => (n ? `, ${events(n)}` : ''),
    others: (n) => `${n} de plus`,
    othersOn: (n, day) => `${n} de plus, ${day}. Ouvrir la journée.`,
    empty: 'Rien n’est prévu cette semaine.', isToday: ' (aujourd’hui)', goesOn: 'suite', by: (name) => `par ${name}`, to: 'à',
    there: (when, name, place) => `${when} pour ${name} (heure locale, ${place})`,
    // One date
    fresh: 'Nouvel événement', one: 'Événement', title: 'Titre', place: 'Lieu', note: 'Note', on: 'Jour', starts: 'Début', until: 'Dernier jour', ends: 'Fin', whole: 'Toute la journée',
    colour: 'Couleur', colours: ['Vert', 'Rose', 'Jaune', 'Bleu', 'Violet'],
    calendarOf: 'Calendrier', mine: 'Mon calendrier', sharedHint: 'Toutes les personnes qui lisent ce babillard voient l’événement.', guests: 'Inviter',
    guestsHint: 'Tapez un nom complet et appuyez sur Entrée, ou choisissez une personne dans la liste. Chaque personne invitée reçoit un message et y répond.',
    people: 'Personnes qui portent ce nom', nobody: (name) => `Personne ne paraît sous le nom « ${name} ». Vérifiez le nom.`,
    several: (name) => `Choisissez la personne pour « ${name} » dans la liste.`, yourself: 'Vous n’avez pas besoin d’invitation à votre propre événement. Retirez votre nom.',
    zoneNote: (place) => `Fuseau horaire des heures : ${place}.`,
    save: 'Enregistrer', saving: 'Enregistrement…', saved: (title) => `« ${title} » est dans le calendrier.`, close: 'Fermer', cancel: 'Annuler l’événement…', author: 'Auteur', when: 'Quand',
    theirs: 'Heure de l’auteur', answers: 'Personnes invitées', answer: 'Votre réponse', shared: 'Babillard',
    sure: 'Annuler cet événement ?', sureText: (title, guests) =>
      (guests ? `« ${title} » quitte votre calendrier et chaque personne invitée est avisée de l’annulation.` : `« ${title} » quitte le calendrier.`),
    goBack: 'Garder l’événement', yesCancel: 'Annuler l’événement',
    cancelled: (title) => `L’événement « ${title} » est annulé.`, unsaved: 'Partir sans enregistrer ?', unsavedText: 'Vos changements à cet événement ne sont pas enregistrés.', stay: 'Revenir',
    leave: 'Ne pas enregistrer',
    wrongTitle, wrongDay, wrongStarts, wrongLast: 'Choisissez un dernier jour. Il ne peut pas précéder le premier.',
    wrongEnds: 'Choisissez l’heure de la fin. Elle ne peut pas précéder le début.',
    // Answers
    accept: 'Accepter', maybe: 'Peut-être', decline: 'Décliner', loading: 'Ouverture de l’événement…', gone, invitation: 'Invitation',
    answered: { yes: 'Vous avez accepté. L’événement est dans votre calendrier.', maybe: 'Vous avez répondu peut-être. L’événement n’est pas dans votre calendrier.',
      no: 'Vous avez décliné. L’événement n’est pas dans votre calendrier.' },
  },
  ANSWERED: { waiting: 'sans réponse', yes: 'accepté', no: 'décliné', maybe: 'peut-être' },
  REFUSED: {
    title: wrongTitle, day: wrongDay, starts: wrongStarts, ends: 'Un événement finit après son début et dure 100 jours au plus. Choisissez une autre fin.',
    invite: 'Un événement peut avoir 50 personnes invitées au plus. Retirez quelques noms.',
    who: 'Une de ces personnes ne peut pas être invitée. Vérifiez les noms.', conference: 'Vous ne pouvez pas écrire dans le calendrier de ce babillard. Choisissez un autre calendrier.',
    full: 'Ce calendrier est plein. Annulez d’abord quelques anciens événements.', NOT_FOUND: gone,
  },
};

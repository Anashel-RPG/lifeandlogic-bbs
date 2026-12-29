// follows: simple, need
// The operator's one-page guide on a picture that may harm a child. The facts were read on the official pages on the day of `checked`. Read them again at each case.
// This page is no legal advice, and no lawyer has read it.
import { link, list, text, type ReadPaper } from './say';

/** Days that the law asks us to keep the data after the notification. The amendment that says one year is adopted and was not in force on the day of `checked`. */
export const SEALED_DAYS = 21;
export const CHECKED = '2026-12-25';

export const GUIDE: ReadPaper = {
  title: 'When an item may harm a child',
  dated: CHECKED,
  parts: [
    { id: 'done', title: 'What the board has already done', blocks: [
      text('The item is sealed: nobody can open it, and that includes you.',
        'Its copy is kept even if its author deletes the account.',
        'The case shows its number, its time, who sent the item, who reported it, and the type, the size and the print of each file.',
        'The words of the report are sealed with the item, and the copy for the police contains them.',
        'If you learn that the report was a mistake, this window can give the item back until you write the date of the notice.'),
    ] },
    { id: 'steps', title: 'What you do today, in this order', blocks: [
      list(
        'Call 911 if a child seems to be in danger now.',
        'Write down the date and the time when you learned of the item.',
        'Notify the police in writing. Our own board was used, so the police come first. Write to the police service of your city, or to the Sûreté du Québec, whose contact page has a form for this.',
        'Put five things in the notice: the offence you believe was committed, what the case says of the material (where it was sent, and the type, the size and the print of each file), '
          + 'how and when you learned of it, the other evidence you have, and the name and contact of the person the police can call.',
        'Write the date of the notice in the case, because the legal period starts from it.',
        'If the report is about a link to another site, report that address to the Canadian Centre for Child Protection in its online form for service providers, and keep its receipt for two years. '
          + 'If you believe our board was used for the offence, the Centre asks you to go to the police.',
        'Ask the police before you suspend the account, because a suspension can warn its owner.'),
    ] },
    { id: 'keep', title: 'How long the sealed item stays', blocks: [
      text('The law asks us to keep the related data for 21 days after the day of the notice, then to destroy it as soon as feasible.',
        'A judge can order a longer time. The board cannot do it yet: it destroys the item on the date that the case shows. Tell the police and the judge this date, and give the copy before it.',
        'An amendment that says one year is adopted, and it was not in force on December 25, 2026. Read the law again at each case. '
          + 'If it is in force, have the number of days changed in workers/bbs/src/words/guide.ts before you write the date of the notice.',
        'The regulations ask for a copy in a secure place that is offline. Ask the police officer how to make it before anybody touches the item.'),
    ] },
    { id: 'never', title: 'What you never do', blocks: [
      list(
        'Never try to see the item, and never ask somebody else to look at it.',
        'Never copy it, send it or attach it to a letter, even to the police. Ask them how they want to receive it.',
        'Never tell the author, the member who reported it or anybody on the board that you notified the police.',
        'Never erase the item, the account or the log before the end of the legal period.',
        'Never search for more of it. The law does not ask you to.'),
    ] },
    { id: 'sources', title: 'Where to read and write', blocks: [
      link('The federal law on mandatory reporting', 'https://laws-lois.justice.gc.ca/eng/acts/I-20.7/FullText.html'),
      link('Its regulations', 'https://laws-lois.justice.gc.ca/eng/regulations/SOR-2011-292/FullText.html'),
      link('Form for service providers, Canadian Centre for Child Protection', 'https://cybertip.ca/en/report/federal/'),
      link('Sûreté du Québec, contact page', 'https://www.sq.gouv.qc.ca/nous-joindre/'),
    ] },
  ],
};

// follows: simple, rule
// The three letters of a date. None names a person: the signature of the letter does, and it changes when they leave.
// The guest's own object writes them, in the guest's language and on the guest's clock.
import type { Lang } from '../shapes/base';
import type { Answer, DateRow } from '../shapes/dates';
import { both, fill, type Both } from '../words/say';
import { whenIn } from './clock';

export type News = 'invited' | 'changed' | 'cancelled';
const SUBJECT: Readonly<Record<News, Both>> = {
  invited: both('Invitation : {title}', 'Invitation: {title}', '초대: {title}'),
  changed: both('Rendez-vous modifié : {title}', 'Date changed: {title}', '행사 변경: {title}'),
  cancelled: both('Rendez-vous annulé : {title}', 'Date cancelled: {title}', '행사 취소: {title}'),
};
const OPENS: Readonly<Record<News, Both>> = {
  invited: both('Vous êtes invité(e) à « {title} ».', 'You are invited to “{title}”.', '“{title}” 행사에 초대받았습니다.'),
  changed: both('« {title} » a changé. Voici le rendez-vous à jour.', '“{title}” changed. This is the date as it is now.', '“{title}” 행사가 바뀌었습니다. 현재 내용은 다음과 같습니다.'),
  cancelled: both('« {title} » est annulé pour vous. Le rendez-vous était prévu à ce moment.', '“{title}” is cancelled for you. It was planned for this time.',
    '“{title}” 행사가 취소되었습니다. 원래 예정된 때는 다음과 같습니다.'),
};
const WHEN = both('Quand : {when}', 'When: {when}', '일시: {when}'), WHERE = both('Où : {place}', 'Where: {place}', '장소: {place}');
const THEIRS = both('À l’heure de la personne qui vous invite : {when}', 'On the clock of the person who invites you: {when}', '초대한 사람 쪽 시간: {when}');
const ASKS = both('Répondez oui, non ou peut-être dans ce message. Le rendez-vous entre dans votre calendrier quand vous répondez oui.',
  'Answer yes, no or maybe in this message. The date enters your calendar when you answer yes.', '이 메시지에서 “수락”, “거절”, “미정” 가운데 하나로 답하세요. 수락하면 행사가 일정에 들어갑니다.');
const KEEPS = both('Votre réponse est conservée et vous pouvez la changer dans ce message.', 'Your answer is kept, and you can change it in this message.', '보낸 답은 그대로 유지됩니다. 이 메시지에서 바꿀 수 있습니다.');
const LEAVES = both('Il n’est plus dans votre calendrier.', 'It is no longer in your calendar.', '이제 일정에 없습니다.');

/** `answer` is what the guest had said before this news. */
export function letterOf(news: News, date: DateRow, answer: Answer, reader: { readonly lang: Lang; readonly zone: string }): { readonly subject: string; readonly body: string } {
  const { lang, zone } = reader, when = whenIn(date, zone, lang), theirs = whenIn(date, date.zone, lang), values = { title: date.title, place: date.place };
  const say = (words: Both, more = {}): string => fill(words[lang], { ...values, ...more }), end = news === 'cancelled' ? (answer === 'yes' ? LEAVES : null) : answer === 'waiting' ? ASKS : KEEPS;
  const facts = [say(WHEN, { when }), ...(theirs === when ? [] : [say(THEIRS, { when: theirs })]), ...(date.place ? [say(WHERE)] : [])].join('\n');
  const body = [say(OPENS[news]), facts, news === 'cancelled' ? '' : date.note, end ? say(end) : ''].filter(Boolean).join('\n\n');
  return { subject: say(SUBJECT[news]).replace(/\s+/g, ' ').trim(), body };
}

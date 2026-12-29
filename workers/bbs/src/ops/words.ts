// follows: simple, quiet
// What the desk writes to people: the receipt, the answer to a report, and what the author of an item reads. The other letters are in src/words/letters.ts.
import { LOCALES, type Lang, type Target } from '../shapes/base';
import type { Reason, Verdict } from '../shapes/ops';
import { letterIn, REASONS_SAID } from '../words/letters';
import { both, fill, plain, readBlock, text, type Block, type Both, type Values } from '../words/say';

interface Written { readonly subject: Both; readonly blocks: readonly Block[] }
const HELLO = text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.'));
const OWN = {
  /** Values: name, number, reason. */
  receipt: {
    subject: both('Votre signalement {number} est arrivé', 'Your report {number} has arrived', '신고 {number} 접수'),
    blocks: [HELLO, text(
      both('Nous avons reçu votre signalement {number}.', 'We have received your report {number}.', '신고 {number} 접수를 마쳤습니다.'),
      both('Le motif que vous avez choisi est « {reason} ».', 'The reason you chose is “{reason}”.', '고르신 이유는 “{reason}”입니다.'),
      both('Une personne le lira et vous trouverez sa réponse ici et dans Signalements.', 'A person will read it, and you will find the answer here and in Reports.',
        '담당자가 신고를 읽습니다. 답변은 메일함과 “신고 내역” 창에서 볼 수 있습니다.'),
      both('La personne concernée ne sait pas qui a fait le signalement.', 'The person concerned does not know who made the report.', '상대방은 누가 신고했는지 모릅니다.'),
    )],
  },
  /** Values: name, what, reason, contact. */
  folded: {
    subject: both('Un de vos envois est replié', 'One of your items is folded', '회원님의 항목이 접혔습니다'),
    blocks: [HELLO, text(
      both('L’exploitant du babillard a replié cet envoi : {what}', 'The operator of the board has folded this item: {what}', 'BBS 운영자가 접은 항목: {what}'),
      both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      both('Les autres membres ne peuvent plus l’ouvrir.', 'The other members can no longer open it.', '다른 회원은 더 이상 이 항목을 열 수 없습니다.'),
    ), text(both('Pour répondre à cette décision, écrivez-nous à cette page : {contact}', 'To answer this decision, write to us on this page: {contact}', '이 결정에 답하려면 다음 페이지에서 알려 주세요: {contact}'))],
  },
  /** Values: name, what, reason. */
  opened: {
    subject: both('Un de vos envois est ouvert de nouveau', 'One of your items is open again', '회원님의 항목이 다시 열렸습니다'),
    blocks: [HELLO, text(
      both('L’exploitant du babillard a relu cet envoi et l’a ouvert de nouveau : {what}', 'The operator of the board has read this item again and opened it: {what}', 'BBS 운영자가 다시 살펴보고 연 항목: {what}'),
      both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
    )],
  },
} as const satisfies Record<string, Written>;

/** An item as its author knows it. A file is removed with the message that holds it, and the title of a line is the name of its room. Null: the title has left with the words of the case. */
export function ownItem(kind: Target['kind'], title: string | null, removed: boolean, lang: Lang): string {
  const whole = kind === 'file' && removed;
  if (kind === 'profile') return both('le texte et l’image de votre profil', 'the text and the picture of your profile', '프로필의 글과 그림')[lang];
  if (title === null) return (kind === 'line' ? both('une de vos lignes de clavardage', 'one of your chat lines', '회원님이 쓴 채팅 한 줄')
    : whole ? both('le message qui contient un de vos fichiers', 'the message that contains one of your files', '회원님의 파일이 든 글 또는 메시지')
      : kind === 'file' ? both('un de vos fichiers', 'one of your files', '회원님의 파일') : both('un de vos messages', 'one of your messages', '회원님의 글 또는 메시지'))[lang];
  return (kind === 'line' ? both(`une de vos lignes de clavardage dans ${title}`, `one of your chat lines in ${title}`, `“${title}” 채팅방에 쓴 한 줄`)
    : whole ? both(`le message qui contient le fichier ${title}`, `the message that contains the file ${title}`, `“${title}” 파일이 든 글 또는 메시지`) : both(title, title, title))[lang];
}
export type Paper = keyof typeof OWN | 'answer' | 'removed';
/** One message for a MailBox, in the language of its reader. */
export function paperOf(what: Paper, lang: Lang, values: Values): { readonly subject: string; readonly body: string } {
  if (what === 'answer' || what === 'removed') {
    const { subject, plain: body } = letterIn(what === 'answer' ? 'reportAnswered' : 'removed', lang, values);
    return { subject, body };
  }
  const { subject, blocks }: Written = OWN[what];
  return { subject: fill(subject[lang], values).replace(/\s+/g, ' ').trim(), body: plain(blocks.map((b) => readBlock(b, lang, values)), lang) };
}
export const reasonIn = (reason: Reason, lang: Lang): string => REASONS_SAID[reason][lang];

/** What the member who reported learns. An act on somebody's account is told as one, and never which. */
const SAID: Readonly<Record<Exclude<Verdict, 'free'> | 'left', Both>> = {
  nothing: both('Nous avons lu cet élément et nous l’avons laissé en place.', 'We read this item and left it in place.', '항목을 읽었고 그대로 두었습니다.'),
  left: both('Nous avons lu ce signalement. Cet élément n’est plus sur le babillard.', 'We read this report. This item is no longer on the board.', '신고를 읽었습니다. 이 항목은 더 이상 BBS에 없습니다.'),
  remove: both('Cet élément est retiré du babillard.', 'This item is removed from the board.', '이 항목을 BBS에서 내렸습니다.'),
  restore: both('Nous avons relu cet élément et nous l’avons ouvert de nouveau.', 'We read this item again and opened it.', '항목을 다시 읽고 열었습니다.'),
  fold: both('Cet élément est replié et les membres ne peuvent plus l’ouvrir.', 'This item is folded, and members can no longer open it.', '이 항목을 접었습니다. 회원은 더 이상 열 수 없습니다.'),
  suspend: both('Nous avons agi sur le compte de cette personne.', 'We have acted on the account of this person.', '이 회원의 계정에 조치를 취했습니다.'),
  ban: both('Nous avons agi sur le compte de cette personne.', 'We have acted on the account of this person.', '이 회원의 계정에 조치를 취했습니다.'),
  seal: both('Cet élément est fermé pour tout le monde. Merci de nous avoir prévenus.', 'This item is closed for everybody. Thank you for telling us.', '이 항목은 모든 사람에게 닫혔습니다. 알려 주셔서 고맙습니다.'),
};
/** A sealed item is answered with one fixed sentence: nothing says what was done with it. `left`: its words were gone when the report was closed. */
export const answerOf = (verdict: Exclude<Verdict, 'free'> | 'left', why: string, lang: Lang): string => (verdict === 'seal' ? SAID.seal[lang] : `${SAID[verdict][lang]} ${why}`);

/** The acts of the log, in the words of the console. */
export const ACTS = {
  nothing: 'closed with no action', remove: 'removed', restore: 'opened again', fold: 'folded', suspend: 'suspended', ban: 'barred', seal: 'sealed', free: 'gave the item back after a mistaken report',
  read: 'read a reported letter', readPost: 'read a reported post', readLine: 'read a reported line', file: 'opened a file of a reported letter',
  filePost: 'opened a file of a reported post', withheld: 'sealed with another case', crowd: 'folded after reports', noticed: 'police notified', gave: 'gave the sealed copy',
  destroyed: 'destroyed the sealed item', restored: 'restored', erased: 'erased the account', receipt: 'gave the receipt of the deletion', notice: 'sent a notice', settings: 'changed the settings',
} as const;
export const NO_REASON = 'No reason was asked for.';

/** A day, as the reader of a letter says it. */
export const dayIn = (at: number, lang: Lang): string => new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: 'long', timeZone: 'America/Toronto' }).format(at);

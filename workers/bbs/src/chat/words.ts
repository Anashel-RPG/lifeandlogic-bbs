// follows: simple
// The letter of an invitation that waits in the MailBox, in the language of the person who receives it.
// It is signed by the one who invites, and its text never names them: when their account ends, the signature leaves by itself.
import type { Lang } from '../shapes/base';
import { both, fill } from '../words/say';

const SUBJECT = both('Invitation à clavarder\u00a0: {room}', 'Invitation to chat: {room}', '채팅 초대: {room}');
const BODY = both(
  'Voici une invitation dans le salon de clavardage «\u00a0{room}\u00a0».\n\nVous pouvez accepter ou décliner ici même. L’invitation reste ouverte pendant {days} jours.\n\n' +
    'Si vous déclinez, personne n’en est avisé.',
  'You are invited to the chat room “{room}”.\n\nYou can accept or decline right here. The invitation stays open for {days} days.\n\nIf you decline, nobody is told.',
    '“{room}” 채팅방에 초대받았습니다.\n\n이 메시지에서 바로 수락하거나 거절할 수 있습니다. 초대는 {days}일 동안 열려 있습니다.\n\n거절해도 아무에게도 알리지 않습니다.',
);
export const invitationLetter = (lang: Lang, values: { readonly room: string; readonly days: number }): { subject: string; body: string } =>
  ({ subject: fill(SUBJECT[lang], values), body: fill(BODY[lang], values) });

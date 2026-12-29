// follows: simple, setting
// The first message of a new member, from the person who greets them: `GREETER` in the settings names that person. One of these is drawn for each new member.
import type { Lang } from '../shapes/base';
import { both, fill, type Both } from './say';

interface Greeting { readonly subject: Both; readonly body: Both }
export const GREETINGS: readonly Greeting[] = [
  { subject: both('Bienvenue, {name}', 'Welcome, {name}', '{name} 님, 환영합니다'),
    body: both('Salut {name},\n\n'
      + 'Je suis super content que tu sois sur le babillard! Fais comme chez toi. '
      + 'Si tu veux dire bonjour à tout le monde, ouvre Babillards et choisis Introduce Yourself.\n\n'
      + '{greeter}',
      'Hi {name},\n\n'
      + 'Super excited you joined the board! Make yourself at home. If you want to say hello to everybody, open Bulletin Boards and choose Introduce Yourself.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\nBBS에 와 주셔서 정말 기쁩니다! 내 집처럼 편하게 지내세요. 모두에게 인사하고 싶으면 “게시판” 창을 열고 Introduce Yourself 게시판을 고르세요.\n\n{greeter}') },
  { subject: both('Content de te voir ici', 'Glad you are here', '만나서 반갑습니다'),
    body: both('Salut {name},\n\n'
      + 'Voir un nouveau nom sur le babillard me fait toujours plaisir. Dis-nous ce qui t’amène dans Introduce Yourself, même en une seule ligne. '
      + 'Tu peux aussi répondre à ce message et je vais le recevoir.\n\n'
      + '{greeter}',
      'Hi {name},\n\n'
      + 'A new name on the board always makes my day. Tell us what brought you here in Introduce Yourself, even in one line. '
      + 'You can also reply to this message and it will reach me.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\nBBS에서 새 이름을 만나면 늘 하루가 즐거워집니다. 어떻게 오셨는지 Introduce Yourself 게시판에 한 줄이라도 남겨 주세요. 이 메시지에 답장하셔도 저에게 옵니다.\n\n{greeter}') },
  { subject: both('Salut {name}!', 'Hey {name}!', '{name} 님, 반갑습니다!'),
    body: both('Salut {name},\n\n'
      + 'Tu es des nôtres, et c’est vraiment le fun! Si tu cherches par où commencer, General est l’endroit où l’on jase de tout. '
      + 'Tu peux aussi créer ton propre BBS avec l’icône « Créer mon BBS ».\n\n'
      + '{greeter}',
      'Hey {name},\n\n'
      + 'You made it, and I am really happy about that! If you wonder where to start, General is where we talk about anything. '
      + 'You can also make a BBS of your own with the Create My BBS icon.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\n드디어 오셨군요. 정말 기쁩니다! 어디서 시작할지 모르겠다면 무슨 이야기든 나누는 General 게시판에 들러 보세요. “내 BBS 만들기” 아이콘으로 자기만의 BBS도 만들 수 있습니다.\n\n{greeter}') },
  { subject: both('Merci d’être là', 'Thanks for joining', '가입해 주셔서 고맙습니다'),
    body: both('Salut {name},\n\n'
      + 'Merci d’avoir pris le temps de t’inscrire. J’ai grandi avec les babillards, et je suis très heureux d’en partager un avec toi. '
      + 'Fais le tour, ouvre toutes les fenêtres et amuse-toi.\n\n'
      + '{greeter}',
      'Hi {name},\n\n'
      + 'Thank you for taking the time to join. I grew up with these boards, and I am very happy to share one with you. '
      + 'Look around, open every window and have fun.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\n시간을 내어 가입해 주셔서 고맙습니다. 저는 이런 BBS와 함께 자랐고 이렇게 한 곳을 나누게 되어 무척 행복합니다. 구석구석 둘러보고 창도 모두 열어 보면서 즐겁게 지내세요.\n\n{greeter}') },
  { subject: both('Ta place est prête', 'Your place is ready', '자리가 준비되었습니다'),
    body: both('Salut {name},\n\n'
      + 'Ton compte est ouvert et je suis content de t’accueillir. Si quelque chose ne marche pas, écris-le dans Support. '
      + 'Tout le monde peut y poser une question.\n\n'
      + '{greeter}',
      'Hi {name},\n\n'
      + 'Your account is open, and I am happy to welcome you. If something does not work, tell us in Support. Anybody can ask a question there.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\n계정이 열렸습니다. 맞이하게 되어 기쁩니다. 잘 안 되는 것이 있으면 Support 게시판에 알려 주세요. 누구나 그곳에서 질문할 수 있습니다.\n\n{greeter}') },
  { subject: both('Un premier message pour toi', 'Your first message', '첫 메시지입니다'),
    body: both('Salut {name},\n\n'
      + 'Une boîte aux lettres vide est un peu triste. Voici donc ton premier message. '
      + 'Raconte-nous à quoi tu joues dans Games, ou montre ce que tu fabriques dans Arts & Crafts. On a hâte de te lire.\n\n'
      + '{greeter}',
      'Hi {name},\n\n'
      + 'An empty MailBox is a little sad, so here is your first message. '
      + 'Tell us what you are playing in Games, or show us what you are making in Arts & Crafts. We look forward to reading you.\n\n'
      + '{greeter}', '{name} 님, 안녕하세요.\n\n메일함이 비어 있으면 조금 쓸쓸하니 첫 메시지를 보냅니다. 요즘 하는 게임은 Games 게시판에, 만들고 있는 것은 Arts & Crafts 게시판에 들려주세요. 글을 기다리겠습니다.\n\n{greeter}') },
];
/** `drawn` is from 0 to 1, and 1 is never drawn. */
export function greetingIn(lang: Lang, drawn: number, values: { readonly name: string; readonly greeter: string }): { readonly subject: string; readonly body: string } {
  const { subject, body } = GREETINGS[Math.floor(drawn * GREETINGS.length)] ?? GREETINGS[0]!;
  return { subject: fill(subject[lang], values), body: fill(body[lang], values) };
}

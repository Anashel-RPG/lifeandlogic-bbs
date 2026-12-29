// follows: simple, quiet
// The small public pages. The board is in English. A page that stops somebody, or that concerns an account, exists in both languages.
import type { Lang } from '../shapes/base';
import { both, fact, link, part, readPaper, text, type Paper, type ReadPaper, type Values } from './say';

export const ABOUT: ReadPaper = {
  title: 'About {board}',
  parts: [
    { id: 'what', title: 'What this is', blocks: [
      text('{board} is a message board with windows, icons, a mailbox, conferences and chat rooms, in the spirit of the boards of the 1990s.',
        'Anybody who is 16 or older can join with an email address, and it is free.',
        'You can read the open conferences without an account.'),
    ] },
    { id: 'who', title: 'Who runs it', blocks: [
      text('{operator} is a small studio in Québec that makes games, stories and software.',
        'Its operator reads the reports, and each decision has a reason that is written down.'),
    ] },
    { id: 'how', title: 'How it treats you', blocks: [
      text('There is no advertising and no audience measurement.',
        'Messages appear in the order they were written.',
        'You can take a copy of your account or delete it yourself.'),
      link('Privacy', '/privacy'), link('Terms and rules', '/terms'),
    ] },
    { id: 'independent', title: 'An independent project', blocks: [
      text('{board} is an independent tribute to the bulletin boards of the 1990s.',
        'It has no link with the companies that made the programs of that time.'),
      link('The boards of the 1990s', '/history'), link('Contact us', '{contact}'),
    ] },
  ],
};

/** The page of a closed country, and of an anonymous network. Both languages show on the same page, French first. */
export const CLOSED_COUNTRY: Paper = {
  title: both('Le babillard est fermé dans votre pays', 'The board is closed in your country', '이 나라에서는 BBS를 이용할 수 없습니다'),
  parts: [part('closed', both('Pourquoi l’accès s’arrête ici', 'Why access stops here', '접속이 여기에서 멈추는 이유'),
    text(
      both('Votre connexion vient d’un pays où {board} n’est pas offert ou d’un réseau qui cache son pays.',
        'Your connection comes from a country where {board} is not offered, or from a network that hides its country.', '{board} 서비스를 제공하지 않는 나라이거나 나라를 숨기는 네트워크에서 접속했습니다.'),
      fact('closed-not-kept', 'public: no table has a country or a network address', 'Votre pays et votre adresse réseau ne sont pas conservés.',
        'Your country and your network address are not stored.', '접속한 나라와 네트워크 주소는 저장하지 않습니다.'),
    ))],
};

export const NOT_FOUND: Paper = {
  title: both('Cette page n’existe pas', 'This page does not exist', '존재하지 않는 페이지입니다'),
  parts: [part('missing', both('Que faire maintenant', 'What to do now', '이제 할 수 있는 일'),
    text(both('L’adresse est inexacte ou son contenu ne vous est pas accessible.', 'The address is wrong, or you do not have access to what it shows.', '주소가 틀렸거나 열람할 수 없는 내용입니다.')),
    link(both('Ouvrir le babillard', 'Open the board', 'BBS 열기'), '/'),
    link(both('Nous écrire', 'Write to us', '문의하기'), '{contact}'))],
};

/** Values: reason, until (a date already written in the reader's language, or the word of `noEnd`). */
export const SUSPENDED: Paper = {
  title: both('Votre compte est suspendu', 'Your account is suspended', '계정이 이용 정지되었습니다'),
  parts: [
    part('why', both('La raison de cette décision', 'The reason for this decision', '이 결정의 이유'),
      text(both('L’exploitant du babillard a donné cette raison : {reason}', 'The operator of the board gave this reason: {reason}', 'BBS 운영자가 밝힌 이유: {reason}')),
      text(both('Fin de la suspension : {until}', 'End of the suspension: {until}', '이용 정지 기한: {until}'))),
    part('answer', both('Comment répondre', 'How to answer', '답하는 방법'),
      text(both('Écrivez-nous avec votre nom de membre et votre version des faits.', 'Write to us with your member name and your side of the story.', '회원 이름과 함께 사정을 적어 보내 주세요.'),
        both('Une personne relit la décision et vous répond.', 'A person reviews the decision and answers you.', '담당자가 결정을 다시 살펴보고 답합니다.')),
      link(both('Répondre à cette décision', 'Answer this decision', '이 결정에 답하기'), '{contact}')),
    part('still', both('Ce que vous pouvez encore faire', 'What you can still do', '계속 할 수 있는 일'),
      text(
        fact('suspended-kept', 'sign: a suspension changes the standing and erases nothing', 'Vos messages et vos fichiers sont conservés.', 'Your messages and your files are kept.',
          '메시지와 파일은 그대로 보관됩니다.'),
        fact('suspended-rights', 'sign: a suspended person keeps the export and the deletion',
          'Vous pouvez télécharger une copie de votre compte, le supprimer ou vous déconnecter.', 'You can download a copy of your account, delete it, or sign out.',
            '계정 사본을 내려받거나 계정을 삭제하거나 로그아웃할 수 있습니다.'),
      )),
  ],
};

/** One sentence each, for a place that is closed or cut. */
export const LINES = {
  noEnd: both('aucune date n’est fixée', 'no date is set', '정해진 날짜 없음'),
  signUpsClosed: both('Les inscriptions sont fermées en ce moment. Vous pouvez lire les conférences ouvertes.', 'Sign-ups are closed for now. You can read the open conferences.',
    '지금은 가입을 받지 않습니다. 공개 게시판은 읽을 수 있습니다.'),
  offline: both('Vous êtes hors ligne. Vous pouvez lire ce qui était ouvert. Vos réponses partiront au retour du réseau.',
    'You are offline. You can read what was open. Your replies will leave when the network returns.', '오프라인 상태입니다. 열려 있던 것은 읽을 수 있습니다. 답글은 네트워크가 돌아오면 전송됩니다.'),
  back: both('Le réseau est revenu et vos réponses partent.', 'The network is back, and your replies are leaving.', '네트워크가 돌아와 답글을 보내고 있습니다.'),
  notSent: both('Votre message n’est pas parti et son texte est encore ici. Vous pouvez réessayer.', 'Your message was not sent, and its text is still here. You can try again.',
    '메시지를 보내지 못했습니다. 내용은 그대로 있으니 다시 시도할 수 있습니다.'),
  privateMessages: both(
    'Les messages privés ne sont pas chiffrés de bout en bout. L’exploitant peut techniquement les ouvrir. Il en ouvre un quand une personne de la conversation le signale ou quand la loi l’exige, '
      + 'et chaque ouverture est inscrite au journal.',
    'Private messages are not encrypted from end to end. The operator can technically open them. They open one when a person in the conversation reports it or when the law requires it, '
      + 'and each opening is written in the log.', '개인 메시지는 종단 간 암호화되지 않습니다. 기술적으로 운영자가 열 수 있습니다. 운영자는 대화에 참여한 사람이 신고했거나 법이 요구할 때 메시지를 엽니다. 열 때마다 기록에 남습니다.'),
} as const;

/** The refusal of a closed country, whole: French, then English. */
export const closedCountry = (values: Values): readonly (ReadPaper & { readonly lang: Lang })[] =>
  (['fr', 'en'] as const).map((lang) => ({ lang, ...readPaper(CLOSED_COUNTRY, lang, values) }));

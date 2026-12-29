// follows: quiet, proof
// The letters that the board sends, and the welcome that waits in the MailBox. `letterIn` gives the subject, the plain text, and the blocks of a simple HTML version.
// A letter to the operator never contains what was reported.
import type { Lang } from '../shapes/base';
import type { Reason } from '../shapes/ops';
import { both, fact, fill, link, list, plain, readBlock, text, type Block, type Both, type ReadBlock, type Values } from './say';

export interface Letter { readonly subject: Both; readonly blocks: readonly Block[] }
export interface ReadLetter { readonly subject: string; readonly blocks: readonly ReadBlock[]; readonly plain: string }

const ANSWER = link(both('Répondre à cette décision', 'Answer this decision', '이 결정에 답하기'), '{contact}');

export const LETTERS = {
  /** Values: link, hours. */
  signIn: {
    subject: both('Votre lien pour entrer sur {board}', 'Your link to {board}', '{board} 로그인 링크'),
    blocks: [
      text(both('Voici le lien que vous avez demandé pour entrer sur {board}.', 'Here is the link you asked for to enter {board}.', '요청하신 {board} 로그인 링크입니다.')),
      link(both('Entrer sur le babillard', 'Enter the board', 'BBS 들어가기'), '{link}'),
      text(
        fact('letter-link-life', 'sign: a link lives as many hours as the setting says',
          'Ce lien fonctionne pendant {hours} heures.', 'This link works for {hours} hours.', '이 링크는 {hours}시간 동안 쓸 수 있습니다.'),
        fact('letter-link-again', 'sign: a link opens five times, within five minutes of its first use',
          'Il s’ouvre encore pendant cinq minutes après sa première utilisation.', 'It opens again for five minutes after its first use.', '처음 쓴 뒤에도 5분 동안은 다시 열립니다.'),
        both('Gardez-le pour vous, car il ouvre votre compte.', 'Keep it to yourself, because it opens your account.', '계정을 여는 링크이니 다른 사람에게 알리지 마세요.'),
      ),
      text(both('Le babillard n’a pas de mot de passe et personne ne vous en demandera jamais un.', 'The board has no password, and nobody will ever ask you for one.',
        '이 BBS에는 비밀번호가 없습니다. 비밀번호를 묻는 일도 절대 없습니다.')),
      text(both('Si vous n’avez pas demandé ce lien, vous pouvez effacer ce courriel.', 'If you did not ask for this link, you can delete this letter.', '링크를 요청하지 않았다면 이 이메일을 삭제하셔도 됩니다.')),
    ],
  },
  /** Values: name, home. It is also the first message in the MailBox. */
  welcome: {
    subject: both('Bienvenue sur {board}', 'Welcome to {board}', '{board} 가입을 환영합니다'),
    blocks: [
      text(
        both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.'),
      ),
      text(
        both('Votre compte est ouvert et ce message est le premier de votre boîte aux lettres.', 'Your account is open, and this message is the first one in your MailBox.',
          '계정이 열렸습니다. 이 메시지는 메일함에 온 첫 메시지입니다.'),
        both('Le babillard s’utilise comme ceux des années 1990 : des icônes à ouvrir, des fenêtres à déplacer et des conférences où l’on se répond.',
          'The board works like the boards of the 1990s: icons to open, windows to move, and conferences where people answer each other.',
            '이곳은 1990년대 BBS처럼 움직입니다. 아이콘을 열고 창을 옮기고 게시판에서 서로 답글을 주고받습니다.'),
      ),
      text(both('Voici trois façons de commencer.', 'Here are three ways to begin.', '처음에 해 볼 만한 일이 세 가지 있습니다.')),
      list(
        both('Ouvrez Babillards et lisez les messages marqués d’un drapeau. Ils sont nouveaux pour vous.', 'Open Bulletin Boards and read the messages that have a flag. They are new to you.',
          '“게시판” 창을 열고 깃발이 붙은 글을 읽어 보세요. 아직 읽지 않은 새 글입니다.'),
        both('Présentez-vous dans Introduce Yourself.', 'Say hello in Introduce Yourself.', '“Introduce Yourself” 게시판에서 인사하세요.'),
        both('Choisissez Soutien sur l’écran d’accueil pour poser vos questions sur le babillard.', 'Choose Support on the home screen to ask about the board.',
          'BBS에 관해 물어볼 것이 있으면 홈 화면에서 “도움 요청” 아이콘을 여세요.'),
      ),
      text(
        fact('letter-not-listed', 'sign: listed and online are off until the person says yes',
          'Votre nom paraît au répertoire et votre présence se montre seulement si vous l’avez choisi à l’inscription.',
          'Your name is in the Directory and your online mark shows only if you chose it when you joined.', '회원 명부의 이름과 온라인 표시는 가입할 때 선택한 경우에만 보입니다.'),
        both('Vous pouvez changer ces choix dans vos réglages.', 'You can change these choices in your settings.', '이 항목은 설정에서 바꿀 수 있습니다.'),
      ),
      link(both('Ouvrir le babillard', 'Open the board', 'BBS 열기'), '{home}'),
    ],
  },
  /** Values: name, reason, until (a date already written in the reader's language). */
  suspended: {
    subject: both('Votre compte est suspendu sur {board}', 'Your account on {board} is suspended', '{board} 계정이 이용 정지되었습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        both('L’exploitant du babillard a suspendu votre compte jusqu’au {until}.', 'The operator of the board has suspended your account until {until}.',
          'BBS 운영자가 계정을 이용 정지했습니다. 이용 정지 기한은 {until}입니다.'),
        both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      ),
      text(
        fact('letter-suspended-kept', 'sign: a suspension changes the standing and erases nothing',
          'Vos messages et vos fichiers sont conservés.', 'Your messages and your files are kept.', '메시지와 파일은 그대로 보관됩니다.'),
        fact('letter-suspended-rights', 'sign: a suspended person keeps the export and the deletion',
          'Vous pouvez encore télécharger une copie de votre compte ou le supprimer.', 'You can still download a copy of your account or delete it.', '계정 사본을 내려받거나 계정을 삭제하는 일은 계속할 수 있습니다.'),
      ),
      text(both('Écrivez-nous avec votre nom de membre et votre version des faits si vous n’êtes pas d’accord.', 'Write to us with your member name and your side of the story if you disagree.',
        '동의하지 않으면 회원 이름과 함께 사정을 적어 보내 주세요.')),
      ANSWER,
    ],
  },
  /** Values: name, reason. A suspension with no date. */
  suspendedOpen: {
    subject: both('Votre compte est suspendu sur {board}', 'Your account on {board} is suspended', '{board} 계정이 이용 정지되었습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        both('L’exploitant du babillard a suspendu votre compte et aucune date de fin n’est fixée.', 'The operator of the board has suspended your account, and no end date is set.',
          'BBS 운영자가 계정을 이용 정지했습니다. 끝나는 날짜는 정해지지 않았습니다.'),
        both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      ),
      text(both('Vous pouvez encore télécharger une copie de votre compte ou le supprimer.', 'You can still download a copy of your account or delete it.', '계정 사본을 내려받거나 계정을 삭제하는 일은 계속할 수 있습니다.')),
      text(both('Écrivez-nous avec votre nom de membre et votre version des faits si vous n’êtes pas d’accord.', 'Write to us with your member name and your side of the story if you disagree.',
        '동의하지 않으면 회원 이름과 함께 사정을 적어 보내 주세요.')),
      ANSWER,
    ],
  },
  /** Values: name, reason. */
  barred: {
    subject: both('Votre compte est fermé sur {board}', 'Your account on {board} is closed', '{board} 계정이 닫혔습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        fact('letter-barred-address', 'sign: the print of a barred address opens no account',
          'L’exploitant du babillard vous a exclu et votre adresse ne peut plus servir à une inscription.',
          'The operator has barred you from the board, and your address can no longer be used to join.', '운영자가 BBS 이용을 금지했습니다. 이 이메일 주소로는 더 이상 가입할 수 없습니다.'),
        both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      ),
      text(both('Écrivez-nous avec votre nom de membre et votre version des faits si vous n’êtes pas d’accord.', 'Write to us with your member name and your side of the story if you disagree.',
        '동의하지 않으면 회원 이름과 함께 사정을 적어 보내 주세요.')),
      text(both('Vous pouvez aussi nous demander une copie de votre compte ou sa suppression.', 'You can also ask us for a copy of your account or for its deletion.', '계정 사본이나 계정 삭제를 요청할 수도 있습니다.')),
      ANSWER,
    ],
  },
  /** Values: name, home. */
  restored: {
    subject: both('Votre compte est rétabli sur {board}', 'Your account on {board} is back', '{board} 계정이 다시 열렸습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        both('Votre compte est rétabli et vous pouvez entrer sur le babillard dès maintenant.', 'Your account is back, and you can enter the board now.', '계정이 다시 열렸습니다. 지금 바로 BBS에 들어갈 수 있습니다.'),
        both('Vous y retrouverez vos messages, vos fichiers et vos conférences.', 'Your messages, your files and your conferences are there.', '메시지, 파일, 게시판은 그대로 있습니다.'),
      ),
      link(both('Ouvrir le babillard', 'Open the board', 'BBS 열기'), '{home}'),
    ],
  },
  /** Values: name, what (the title of the item), reason. */
  removed: {
    subject: both('Un de vos envois a été retiré sur {board}', 'One of your items on {board} was removed', '{board} 운영자가 회원님의 항목을 내렸습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        both('L’exploitant du babillard a retiré cet envoi : {what}', 'The operator of the board has removed this item: {what}', 'BBS 운영자가 내린 항목: {what}'),
        both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      ),
      text(both('Votre compte reste ouvert.', 'Your account stays open.', '계정은 계속 쓸 수 있습니다.')),
      text(fact('letter-removed-thirty', 'conf: the text of a removed post leaves after 30 days',
        'Écrivez-nous dans les 30 jours si vous n’êtes pas d’accord, parce que le texte d’une publication retirée s’efface ensuite.',
        'Write to us within 30 days if you disagree, because the text of a removed post is then erased.', '동의하지 않으면 30일 안에 알려 주세요. 내린 글의 본문은 30일이 지나면 삭제됩니다.')),
      ANSWER,
    ],
  },
  /** Values: name, number, answer. It names nobody. */
  reportAnswered: {
    subject: both('Réponse à votre signalement {number}', 'Answer to your report {number}', '신고 {number} 답변'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        both('Nous avons examiné votre signalement {number} et pris une décision.', 'We have looked at your report {number} and made a decision.', '신고 {number} 내용을 살펴보고 결정을 내렸습니다.'),
        both('{answer}', '{answer}', '{answer}'),
      ),
      text(
        fact('letter-report-secret', 'ops: the reported person never receives the name of who reported',
          'La personne concernée ne sait pas qui a fait le signalement.', 'The person concerned does not know who made the report.', '상대방은 누가 신고했는지 모릅니다.'),
        both('Merci de nous avoir écrit.', 'Thank you for writing to us.', '알려 주셔서 고맙습니다.'),
      ),
      link(both('Demander une nouvelle lecture', 'Ask for a second look', '다시 살펴보도록 요청하기'), '{contact}'),
    ],
  },
  /** Values: number, receipt. It is the last letter, and it leaves before the address is erased. */
  deleted: {
    subject: both('Votre compte sur {board} est supprimé', 'Your account on {board} is deleted', '{board} 계정이 삭제되었습니다'),
    blocks: [
      text(
        fact('letter-deleted-now', 'leave: the end of an account ends every session first',
          'Votre compte est supprimé et toutes vos sessions sont fermées.', 'Your account is deleted, and all your sessions are closed.', '계정이 삭제되었고 모든 세션이 닫혔습니다.'),
        both('Votre reçu porte le numéro {number}.', 'Your receipt has the number {number}.', '확인서 번호: {number}.'),
      ),
      text(
        fact('letter-deleted-receipt', 'leave: the receipt lists each store that was visited',
          'Il montre chaque registre visité et ce qui y reste.', 'It shows each store that was visited and what stays there.', '확인서에는 확인한 저장소와 그곳에 남는 것이 모두 나옵니다.'),
        fact('letter-deleted-again', 'leave: the second visit, a day later',
          'Un second passage a lieu une journée plus tard.', 'A second visit comes a day later.', '하루 뒤에 한 번 더 확인합니다.'),
        fact('letter-deleted-copies', 'leave: night copies, lifecycle 30 days',
          'Les copies de sûreté s’effacent en 30 jours au plus.', 'The safety copies are erased within 30 days.', '안전 사본은 30일 안에 삭제됩니다.'),
      ),
      link(both('Voir le reçu', 'See the receipt', '확인서 보기'), '{receipt}'),
      text(both('Écrivez-nous sans attendre si vous n’avez pas demandé cette suppression.', 'Write to us right away if you did not ask for this deletion.', '삭제를 요청하지 않았다면 바로 알려 주세요.')),
      link(both('Nous écrire', 'Write to us', '문의하기'), '{contact}'),
    ],
  },
  /** Values: number, receipt, reason. The operator ended the account of a suspended member. */
  erased: {
    subject: both('Votre compte sur {board} est supprimé', 'Your account on {board} is deleted', '{board} 계정이 삭제되었습니다'),
    blocks: [
      text(
        fact('letter-erased-now', 'leave: the operator ends the account of a suspended member, as its own deletion does',
          'L’exploitant du babillard a supprimé votre compte et toutes vos sessions sont fermées.', 'The operator of the board has deleted your account, and all your sessions are closed.',
            'BBS 운영자가 계정을 삭제했고 모든 세션이 닫혔습니다.'),
        both('Voici la raison qu’il a donnée : {reason}', 'This is the reason given: {reason}', '운영자가 밝힌 이유: {reason}'),
      ),
      text(
        both('Votre reçu porte le numéro {number}.', 'Your receipt has the number {number}.', '확인서 번호: {number}.'),
        fact('letter-erased-receipt', 'leave: the receipt lists each store that was visited',
          'Il montre chaque registre visité et ce qui y reste.', 'It shows each store that was visited and what stays there.', '확인서에는 확인한 저장소와 그곳에 남는 것이 모두 나옵니다.'),
        fact('letter-erased-copies', 'leave: night copies, lifecycle 30 days',
          'Les copies de sûreté s’effacent en 30 jours au plus.', 'The safety copies are erased within 30 days.', '안전 사본은 30일 안에 삭제됩니다.'),
      ),
      link(both('Voir le reçu', 'See the receipt', '확인서 보기'), '{receipt}'),
      text(both('Écrivez-nous avec votre nom de membre et votre version des faits si vous n’êtes pas d’accord.', 'Write to us with your member name and your side of the story if you disagree.',
        '동의하지 않으면 회원 이름과 함께 사정을 적어 보내 주세요.')),
      ANSWER,
    ],
  },
  /** Values: name, until, home. The letter has no link to the file itself. */
  copyReady: {
    subject: both('La copie de votre compte est prête', 'The copy of your account is ready', '계정 사본이 준비되었습니다'),
    blocks: [
      text(both('Bonjour {name},', 'Hello {name},', '{name} 님, 안녕하세요.')),
      text(
        fact('letter-copy-ready', 'leave: the letter leaves once the copy is written whole',
          'La copie de votre compte est prête à télécharger.', 'The copy of your account is ready to download.', '계정 사본을 내려받을 수 있습니다.'),
        fact('letter-copy-holds', 'leave: the parts of the copy of an account',
          'Elle contient votre profil, vos messages, vos publications, vos rendez-vous et vos fichiers.', 'It contains your profile, your messages, your posts, your dates and your files.',
            '프로필, 메시지, 글, 일정, 파일이 들어 있습니다.'),
      ),
      text(
        fact('letter-copy-until', 'leave: the export has its end date, then its file is erased',
          'Vous pouvez la télécharger jusqu’au {until} et elle s’efface ensuite.', 'You can download it until {until}, and it is then erased.', '내려받을 수 있는 기한은 {until}입니다. 기한이 지나면 사본이 삭제됩니다.'),
        fact('letter-copy-recent', 'leave: a session of less than 12 hours opens the export',
          'Le babillard vous demandera un nouveau lien si votre connexion date de plus de 12 heures.', 'The board asks you for a new link if you signed in more than 12 hours ago.',
            '로그인한 지 12시간이 넘었으면 새 링크가 필요합니다.'),
      ),
      link(both('Ouvrir le babillard', 'Open the board', 'BBS 열기'), '{home}'),
    ],
  },
  /** To the operator. Values: number, reason (a label of REASONS_SAID), console. */
  alertReport: {
    subject: both('Signalement {number} à examiner sur {board}', 'Report {number} is waiting on {board}', '{board} 신고 {number} 처리 대기'),
    blocks: [
      text(
        both('Un signalement attend votre décision.', 'A report is waiting for your decision.', '결정을 기다리는 신고가 있습니다.'),
        both('Il porte le numéro {number} et le motif choisi est « {reason} ».', 'Its number is {number}, and the reason chosen is “{reason}”.', '신고 번호는 {number}입니다. 신고한 사람이 고른 이유는 “{reason}”입니다.'),
        fact('letter-alert-empty', 'ops: the alert has a number and a reason, and no text of the item',
          'Ce courriel ne contient rien de l’élément signalé.', 'This letter contains nothing of the reported item.', '이 이메일에는 신고된 항목의 내용이 전혀 들어 있지 않습니다.'),
      ),
      link(both('Ouvrir la console', 'Open the console', '콘솔 열기'), '{console}'),
    ],
  },
  /** To the operator, for a picture that may harm a child. Values: number, console. */
  alertSealed: {
    subject: both('Élément scellé, dossier {number} sur {board}', 'Sealed item, case {number} on {board}', '{board} 봉인된 항목, 사건 {number}'),
    blocks: [
      text(
        both('Un membre a signalé un élément qui peut faire du tort à un enfant.', 'A member reported an item that may harm a child.', '아동에게 해를 끼칠 수 있는 항목을 회원이 신고했습니다.'),
        fact('letter-alert-sealed', 'ops: the verdict “seal” closes the item for everybody, the operator included',
          'L’élément est scellé et personne ne peut l’ouvrir, vous compris.', 'The item is sealed, and nobody can open it, including you.', '항목은 봉인되었습니다. 운영자를 포함해 아무도 열 수 없습니다.'),
        both('Ne cherchez pas à le voir.', 'Do not try to see it.', '항목을 보려고 하지 마세요.'),
        both('Lisez le guide de l’exploitant et suivez ses étapes aujourd’hui.', 'Read the operator’s guide and follow its steps today.', '오늘 안에 운영자 설명서를 읽고 그 단계를 따르세요.'),
      ),
      link(both('Ouvrir la console', 'Open the console', '콘솔 열기'), '{console}'),
    ],
  },
  /** To the operator, when a limit of the whole board is reached. Values: what, console. */
  alertLimit: {
    subject: both('Une limite est atteinte sur {board}', 'A limit is reached on {board}', '{board} 한도 도달'),
    blocks: [
      text(
        both('Le babillard a atteint cette limite : {what}', 'The board has reached this limit: {what}', 'BBS가 도달한 한도: {what}'),
        both('Les membres déjà connectés continuent.', 'Members who are signed in continue.', '로그인한 회원은 계속 이용할 수 있습니다.'),
      ),
      link(both('Ouvrir la console', 'Open the console', '콘솔 열기'), '{console}'),
    ],
  },
} satisfies Record<string, Letter>;
export type LetterName = keyof typeof LETTERS;

/** Below every letter. */
export const FOOT: readonly Block[] = [
  text(both('Ce courriel vient de {board}, un babillard de {operator}.', 'This letter comes from {board}, a message board by {operator}.', '{operator} 팀이 운영하는 {board}에서 보낸 이메일입니다.')),
  link(both('Nous joindre', 'Contact us', '문의하기'), '{contact}'),
];

/** The reasons of a report, as the form, the case and the letters name them. */
export const REASONS_SAID: Readonly<Record<Reason, Both>> = {
  spam: both('Pourriel ou publicité', 'Spam or advertising', '스팸 또는 광고'),
  harass: both('Harcèlement ou menace', 'Harassment or threat', '괴롭힘 또는 위협'),
  hate: both('Propos haineux', 'Hate', '혐오'),
  illegal: both('Contenu illégal', 'Illegal content', '불법 콘텐츠'),
  copyright: both('Droit d’auteur', 'Copyright', '저작권'),
  child: both('Image sexuelle ou violente d’un enfant', 'Sexual or violent picture of a child', '아동의 성적이거나 폭력적인 이미지'),
  underage: both('Personne de moins de 16 ans', 'Person under 16', '16세 미만인 사람'),
  other: both('Autre motif', 'Another reason', '다른 이유'),
};

/** One letter in one language. It throws when a value is missing, so a letter with a hole never leaves. */
export function letterIn(name: LetterName, lang: Lang, values: Values): ReadLetter {
  const { subject, blocks }: Letter = LETTERS[name], read = [...blocks, ...FOOT].map((b) => readBlock(b, lang, values));
  // A subject is one line: a name or a title with a line break in it cannot add a header to the letter.
  return { subject: fill(subject[lang], values).replace(/\s+/g, ' ').trim(), blocks: read, plain: plain(read, lang) };
}

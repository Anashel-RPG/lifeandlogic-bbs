// follows: quiet, simple
// The words of the sign-in card, of its other side, of the page of the link, and of the choice of a name.
// The board says the same words for an address that it knows and for one that it does not.
import type { Lang } from '../shapes/base';
import { both, fact, fill, type Both, type Sentence, type Values } from './say';

/** The card. */
export const CARD = {
  title: both('Entrer sur {board}', 'Enter {board}', '{board} 들어가기'),
  lead: fact('card-address', 'sign: the link leaves for the address that was typed',
    'Écrivez votre adresse courriel et nous vous envoyons un lien qui ouvre votre compte.', 'Type your email address, and we send you a link that opens your account.',
      '이메일 주소를 입력하면 계정을 여는 링크를 보냅니다.'),
  fresh: both('Le même lien sert à vous inscrire si vous êtes ici pour la première fois.', 'The same link lets you join if this is your first time here.', '처음 오셨다면 같은 링크로 가입할 수 있습니다.'),
  noPassword: both('Il n’y a pas de mot de passe.', 'There is no password.', '비밀번호는 없습니다.'),
  email: both('Adresse courriel', 'Email address', '이메일 주소'),
  send: both('Envoyer le lien', 'Send the link', '링크 보내기'),
  guest: both('Entrer comme visiteur', 'Enter as a guest', '방문자로 들어가기'),
  cancel: both('Annuler', 'Cancel', '취소'),
  replying: both('Entrez pour répondre à cette publication. Vous y reviendrez ensuite.', 'Sign in to reply to this post. You come back to it right after.', '이 글에 답하려면 로그인하세요. 로그인하면 바로 이 글로 돌아옵니다.'),
  terms: both('Conditions et règles', 'Terms and rules', '이용 약관과 규칙'),
  privacy: both('Confidentialité', 'Privacy', '개인정보 처리방침'),
  language: both('Langue', 'Language', '언어'),
} as const satisfies Record<string, Sentence>;

/** The other side of the card. Values: email, hours, time. */
export const SENT = {
  title: both('Regardez votre boîte de réception', 'Check your mail box', '받은 편지함을 확인하세요'),
  lead: both('Un courriel part pour {email}.', 'A letter is on its way to {email}.', '{email} 주소로 이메일을 보내고 있습니다.'),
  life: fact('sent-link-life', 'sign: a link lives as many hours as the setting says', 'Son lien fonctionne pendant {hours} heures.', 'Its link works for {hours} hours.',
    '이메일의 링크는 {hours}시간 동안 쓸 수 있습니다.'),
  spam: both('Regardez aussi dans les courriels indésirables.', 'Look in the spam folder too.', '스팸함도 확인하세요.'),
  keep: both('Ouvrez-le de préférence dans ce navigateur.', 'Open it in this browser if you can.', '되도록 이 브라우저에서 여세요.'),
  other: both('Utiliser une autre adresse', 'Use another address', '다른 주소 쓰기'),
  again: both('Envoyer un autre courriel', 'Send another letter', '이메일 다시 보내기'),
  wait: both('Vous pourrez demander un autre courriel à {time}.', 'You can ask for another letter at {time}.', '{time} 이후에 이메일을 다시 요청할 수 있습니다.'),
} as const satisfies Record<string, Sentence>;

/** The page that the letter opens. */
export const ARRIVAL = {
  working: both('Nous ouvrons votre compte.', 'We are opening your account.', '계정을 여는 중입니다.'),
  slow: both('La connexion prend plus de temps que d’habitude. Vous pouvez attendre ou annuler.', 'Signing in takes longer than usual. You can wait or cancel.',
    '로그인이 평소보다 오래 걸립니다. 기다리거나 취소할 수 있습니다.'),
  offline: both('Le réseau est coupé. Votre lien reste bon et vous pouvez réessayer dès que le réseau revient.',
    'The network is down. Your link is still good, and you can try again when the network is back.', '네트워크가 끊어졌습니다. 링크는 아직 쓸 수 있으니 네트워크가 돌아오면 다시 시도하세요.'),
  over: both('Ce lien est terminé. Demandez-en un nouveau et il arrivera par courriel.', 'This link is over. Ask for a new one, and it will come by email.', '기한이 끝난 링크입니다. 새 링크를 요청하면 이메일로 보냅니다.'),
  closed: both('Ce navigateur ressemble à un robot et le lien reste intact. Demandez un nouveau lien depuis ce navigateur pour entrer.',
    'This browser looks like a robot, and the link was left untouched. Ask for a new link from this browser to enter.', '이 브라우저가 로봇처럼 보여 링크를 쓰지 않고 그대로 두었습니다. 들어가려면 이 브라우저에서 새 링크를 요청하세요.'),
  retry: both('Réessayer', 'Try again', '다시 시도'),
  renew: both('Demander un nouveau lien', 'Ask for a new link', '새 링크 요청'),
  cancel: both('Annuler', 'Cancel', '취소'),
} as const satisfies Record<string, Sentence>;

/** The choice of a name. Values: least, most. */
export const JOIN = {
  title: both('Choisissez votre pseudonyme', 'Choose your nickname', '닉네임 정하기'),
  lead: fact('join-name', 'people: a profile gives its name to every member',
    'Ce pseudonyme signe vos messages et chaque membre peut le voir.', 'This nickname signs your messages, and every member can see it.', '닉네임은 글과 메시지에 표시되고 모든 회원이 볼 수 있습니다.'),
  name: both('Pseudonyme', 'Nickname', '닉네임'),
  nameHint: both('Inventez-le et laissez votre vrai nom de côté. Il compte de {least} à {most} caractères.',
    'Invent it, and leave your real name out of it. It has {least} to {most} characters.', '실명을 넣지 말고 새로 지으세요. 길이는 {least}자에서 {most}자까지입니다.'),
  choices: both('Vos choix', 'Your choices', '선택 항목'),
  listed: both('Me mettre au Répertoire', 'List me in the Directory', '회원 명부에 올리기'),
  listedHint: fact('join-listed', 'sign: listed is off until the person says yes',
    'Les membres peuvent alors vous trouver par votre pseudonyme.', 'Members can then find you by your nickname.', '회원들이 닉네임으로 찾을 수 있게 됩니다.'),
  online: both('Montrer quand je suis en ligne', 'Show when I am online', '온라인 상태 표시'),
  onlineHint: fact('join-online', 'sign: online is off until the person says yes',
    'Les membres voient alors que vous êtes là et peuvent vous inviter à clavarder.', 'Members then see that you are here and can invite you to chat.', '회원들이 접속 중인 것을 보고 채팅에 초대할 수 있게 됩니다.'),
  later: both('Vous pouvez changer ces deux choix dans vos réglages.', 'You can change both choices in your settings.', '두 항목은 설정에서 바꿀 수 있습니다.'),
  sixteen: both('J’ai 16 ans ou plus', 'I am 16 or older', '16세 이상입니다'),
  sixteenHint: fact('join-sixteen', 'sign: join writes the yes and its date', 'Nous conservons cette réponse avec sa date.', 'We store this answer with its date.', '이 답을 날짜와 함께 보관합니다.'),
  rules: both('J’accepte les conditions et les règles du babillard', 'I accept the terms and the rules of the board', 'BBS의 이용 약관과 규칙에 동의합니다'),
  rulesTitle: both('Les règles en bref', 'The rules in short', '간추린 규칙'),
  readTerms: both('Lire les conditions', 'Read the terms', '이용 약관 읽기'),
  readPrivacy: both('Lire la politique de confidentialité', 'Read the privacy policy', '개인정보 처리방침 읽기'),
  zone: both('Fuseau horaire', 'Time zone', '시간대'),
  enter: both('Entrer', 'Enter', '들어가기'),
  leave: both('Annuler et partir', 'Cancel and leave', '취소하고 나가기'),
} as const satisfies Record<string, Sentence>;

/** The rules, short enough to be read beside the box. The whole text is in terms.ts. */
export const RULES: readonly Both[] = [
  both('Respectez les gens, même quand vous n’êtes pas d’accord.', 'Respect people, even when you disagree.', '의견이 달라도 사람을 존중하세요.'),
  both('Publiez ce que vous avez fait ou ce que vous avez le droit de partager.', 'Post what you made or what you have the right to share.', '직접 만든 것이나 공유할 권리가 있는 것을 올리세요.'),
  both('Gardez privés les renseignements des autres.', 'Keep other people’s information private.', '다른 사람의 개인정보를 공개하지 마세요.'),
  both('Le contenu sexuel, la haine, les menaces et les pourriels sont interdits.', 'Sexual content, hate, threats and spam are forbidden.', '성적인 콘텐츠, 혐오, 위협, 스팸은 금지됩니다.'),
  both('Signalez ce qui enfreint les règles et l’exploitant décidera.', 'Report what breaks the rules, and the operator will decide.', '규칙을 어긴 것을 보면 신고하세요. 결정은 운영자가 합니다.'),
];

/** What went wrong, and what to do. The keys are the `why` of the answer, and `else` is true after any failure. Values: least, most, time. */
export const JOIN_ERRORS = {
  email: both('Cette adresse est incomplète. Vérifiez-la et envoyez de nouveau.', 'This address is not complete. Check it and send again.', '주소가 완전하지 않습니다. 확인하고 다시 보내세요.'),
  taken: both('Ce pseudonyme est déjà pris. Essayez-en un autre.', 'This nickname is taken. Try another one.', '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력하세요.'),
  letters: both('Ce pseudonyme contient un signe que nous ne pouvons pas afficher. Utilisez des lettres et des chiffres.',
    'This nickname contains a sign that we cannot show. Use letters and figures.', '닉네임에 표시할 수 없는 기호가 있습니다. 글자와 숫자를 쓰세요.'),
  short: both('Ce pseudonyme est trop court. Il faut au moins {least} caractères.', 'This nickname is too short. It needs at least {least} characters.', '닉네임이 너무 짧습니다. {least}자 이상이어야 합니다.'),
  kept: both('Ce pseudonyme est réservé au babillard. Essayez-en un autre.', 'This nickname belongs to the board. Try another one.', 'BBS에서 따로 쓰는 닉네임입니다. 다른 닉네임을 입력하세요.'),
  sixteen: both('Cochez la case de l’âge si vous avez 16 ans ou plus. Le babillard est fermé aux plus jeunes.', 'Check the age box if you are 16 or older. The board is closed to younger people.',
    '16세 이상이면 나이 확인란에 표시하세요. 더 어린 사람은 BBS를 이용할 수 없습니다.'),
  rules: both('Acceptez les conditions et les règles pour entrer.', 'Accept the terms and the rules to enter.', '들어가려면 이용 약관과 규칙에 동의하세요.'),
  slow: both('Beaucoup de demandes arrivent en ce moment. Vous pourrez réessayer à {time}.', 'Many requests are arriving right now. You can try again at {time}.',
    '지금 요청이 많습니다. {time} 이후에 다시 시도할 수 있습니다.'),
  closed: both('Les inscriptions sont fermées en ce moment. Vous pouvez lire les conférences ouvertes.', 'Sign-ups are closed for now. You can read the open conferences.',
    '지금은 가입을 받지 않습니다. 공개 게시판은 읽을 수 있습니다.'),
  offline: both('Le réseau est coupé. Ce que vous avez écrit est encore ici et vous pouvez réessayer.', 'The network is down. What you typed is still here, and you can try again.',
    '네트워크가 끊어졌습니다. 입력한 내용은 그대로 있으니 다시 시도할 수 있습니다.'),
  else: both('Nous n’avons pas reçu de réponse. Ce que vous avez écrit est encore ici et vous pouvez réessayer.', 'We received no answer. What you typed is still here, and you can try again.',
    '응답을 받지 못했습니다. 입력한 내용은 그대로 있으니 다시 시도할 수 있습니다.'),
} as const satisfies Record<string, Both>;
export type JoinError = keyof typeof JOIN_ERRORS;

/** The sentence of an error. A word that we do not know gets the general one. */
export function joinError(why: string | undefined, lang: Lang, values: Values = {}): string {
  const known = why !== undefined && Object.hasOwn(JOIN_ERRORS, why) ? JOIN_ERRORS[why as JoinError] : JOIN_ERRORS.else;
  try { return fill(known[lang], values); } catch { return JOIN_ERRORS.else[lang]; }
}

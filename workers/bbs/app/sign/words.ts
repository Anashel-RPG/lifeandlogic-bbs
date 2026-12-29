// follows: simple, quiet
// The words of these screens that src/words does not have. The first ones exist in both languages, side by side.
import { both } from '../../src/words/say';
import { speak } from '../tongues/speak';

export const SPLASH = {
  open: both('Faites le tour. Aucun compte requis.', 'Look around. No account needed.', '둘러보세요. 계정은 필요 없습니다.'),
  closed: both('Les inscriptions sont fermées.', 'Sign-ups are closed.', '지금은 가입을 받지 않습니다.'),
  connect: both('Se connecter…', 'Connect…', '접속…'),
  art: both('Un phare la nuit', 'A lighthouse at night', '밤의 등대'),
  theme: both('Choisissez votre thème', 'Choose your theme', '테마를 고르세요'),
} as const;

export const CARD_MORE = {
  head: both('Un lien par courriel', 'A link by email', '이메일로 받는 링크'),
  back: both('Vous reviendrez au même endroit après la connexion.', 'You come back to the same place after you sign in.', '로그인하면 보던 곳으로 돌아옵니다.'),
  sending: both('Votre demande part.', 'Your request is on its way.', '요청을 보내는 중입니다.'),
  slow: both('La réponse prend plus de temps que d’habitude. Vous pouvez attendre ou annuler.', 'The answer takes longer than usual. You can wait or cancel.', '응답이 평소보다 늦습니다. 기다리거나 취소할 수 있습니다.'),
  cut: both('Le réseau est coupé. Votre adresse est encore ici et la demande partira au retour du réseau.',
    'The network is down. Your address is still here, and the request will leave when the network returns.', '네트워크가 끊어졌습니다. 입력한 주소는 그대로 있고 네트워크가 돌아오면 요청을 보냅니다.'),
  stopped: both('La demande est arrêtée. Votre adresse est encore ici.', 'The request is stopped. Your address is still here.', '요청을 멈췄습니다. 입력한 주소는 그대로 있습니다.'),
  blocked: both('Cette demande a été bloquée avant d’arriver au babillard. Réessayez dans quelques minutes ou depuis un autre réseau.',
    'This request was blocked before it reached the board. Try again in a few minutes or from another network.', '요청이 BBS에 닿기 전에 차단되었습니다. 몇 분 뒤에 또는 다른 네트워크에서 다시 시도하세요.'),
  waiting: both('En attente', 'Waiting', '대기 중'),
  offline: both('Hors ligne', 'Offline', '오프라인'),
} as const;

/** Values: email, left. */
export const SENT_MORE = {
  asked: both('Votre demande pour {email} est reçue.', 'Your request for {email} is received.', '{email} 주소의 요청을 받았습니다.'),
  closed: both('Les inscriptions sont fermées en ce moment. Nous envoyons un courriel seulement à une adresse qui a déjà un compte ou une invitation.',
    'Sign-ups are closed for now. We send a letter only to an address that already has an account or an invitation.', '지금은 가입을 받지 않습니다. 이미 계정이나 초대가 있는 주소에만 이메일을 보냅니다.'),
  wait: both('Vous pourrez demander un autre courriel dans {left}.', 'You can ask for another letter in {left}.', '{left} 뒤에 이메일을 다시 요청할 수 있습니다.'),
  now: both('Vous pouvez maintenant demander un autre courriel.', 'You can ask for another letter now.', '이제 이메일을 다시 요청할 수 있습니다.'),
  app: both('Ouvrez-le sur cet appareil. Il vous ramène dans l’application.', 'Open it on this device. It brings you back to the app.', '이 기기에서 이메일을 여세요. 앱으로 돌아오게 됩니다.'),
  more: both('Un autre courriel part pour {email}.', 'Another letter is on its way to {email}.', '{email} 주소로 이메일을 다시 보내고 있습니다.'),
} as const;

/** Values: name. */
export const ARRIVAL_MORE = {
  title: both('Votre connexion', 'Your sign-in', '로그인'),
  busy: both('Beaucoup de demandes arrivent en ce moment. Votre lien reste bon et vous pouvez réessayer dans une minute.',
    'Many requests are arriving right now. Your link is still good, and you can try again in a minute.', '지금 요청이 많습니다. 링크는 아직 쓸 수 있으니 1분 뒤에 다시 시도하세요.'),
  app: both('Vous avez demandé ce lien dans l’application. Votre compte s’ouvre là et vous pouvez fermer cette page.', 'You asked for this link in the app. Your account opens there, and you can close this page.',
    '앱에서 요청한 링크입니다. 계정은 앱에서 열리니 이 페이지는 닫아도 됩니다.'),
  toApp: both('Ouvrir l’application', 'Open the App', '앱 열기'),
  here: both('Entrer ici', 'Enter here', '여기에서 들어가기'),
  other: both('Votre session est ouverte sous le nom {name}. Ce lien ouvre un autre compte.', 'You are signed in as {name}. This link opens another account.',
    '지금 {name} 계정으로 로그인되어 있습니다. 이 링크는 다른 계정을 엽니다.'),
  stay: both('Garder le compte {name}', 'Stay as {name}', '{name} 계정 유지'),
  open: both('Ouvrir l’autre compte', 'Open the Other Account', '다른 계정 열기'),
  silent: both('Nous n’avons pas reçu de réponse. Votre lien reste bon et vous pouvez réessayer.', 'We received no answer. Your link is still good, and you can try again.',
    '응답을 받지 못했습니다. 링크는 아직 쓸 수 있으니 다시 시도하세요.'),
} as const;

export const JOIN_MORE = {
  stay: both('Choisissez un pseudonyme pour entrer. Le bouton « Annuler et partir » vous déconnecte.', 'Choose a nickname to enter. The “Cancel and leave” button signs you out.',
    '들어가려면 닉네임을 정하세요. “취소하고 나가기” 버튼을 누르면 로그아웃됩니다.'),
  entering: both('Nous préparons votre écran d’accueil.', 'We are preparing your home screen.', '홈 화면을 준비하는 중입니다.'),
  long: both('Ce pseudonyme est trop long. Il peut avoir {most} caractères au maximum.', 'This nickname is too long. It can have {most} characters at most.', '닉네임이 너무 깁니다. {most}자까지 쓸 수 있습니다.'),
} as const;

/** Values: n. */
export const SUSPENDED_MORE = {
  copy: both('Copie de mon compte…', 'Copy of My Account…', '내 계정 사본…'),
  remove: both('Supprimer mon compte…', 'Delete My Account…', '내 계정 삭제…'),
  out: both('Me déconnecter', 'Sign Out', '로그아웃'),
  stay: both('Cette fenêtre reste ouverte. Le bouton « Me déconnecter » vous déconnecte.', 'This window stays open. The “Sign Out” button signs you out.', '이 창은 열린 채로 있습니다. “로그아웃” 버튼을 누르면 로그아웃됩니다.'),
  unsentOne: both('Un message attendait sur cet appareil. Il n’a pas été envoyé et il a été supprimé.', 'One message was waiting on this device. It was not sent, and it was removed.',
    '이 기기에서 기다리던 메시지 1개를 보내지 못하고 지웠습니다.'),
  unsentMany: both('{n} messages attendaient sur cet appareil. Ils n’ont pas été envoyés et ils ont été supprimés.',
    '{n} messages were waiting on this device. They were not sent, and they were removed.', '이 기기에서 기다리던 메시지 {n}개를 보내지 못하고 지웠습니다.'),
} as const;

/** Session Status is for members, and the board itself is in English. */
export const SESSION = {
  title: 'Session Status', table: 'Your session', heads: ['Session', 'Status'],
  account: 'Account', connection: 'Connection', here: 'Time in this tab', waiting: 'Queued messages', unread: 'Unread messages', storage: 'Storage',
  online: 'Online', offline: 'Offline', chosen: 'Working offline', time: (minutes: number, seconds: number): string => `${minutes} min ${seconds} sec`,
  used: (used: string, most: string): string => `${used} of ${most}`,
  list: 'Where you are signed in', columns: ['Device', 'Signed in', 'Last seen'], thisOne: 'this device', ends: (when: string): string => `ends ${when}`,
  end: 'End Session', endOthers: 'End All Others', close: 'Close', since: (at: string): string => `Signed in ${at}`,
  ended: 'The session is ended.', endedOthers: 'All your other sessions are ended.',
} as const;
speak('sign', { SESSION });

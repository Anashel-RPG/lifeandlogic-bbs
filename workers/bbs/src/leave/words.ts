// follows: simple, need
// The words around what a member wrote, on the page of their copy. What they wrote is never changed.
import type { Lang } from '../shapes/base';
import { both, type Both } from '../words/say';

/** The title of each part, by the name that its layer gives it. A part with another name shows that name. */
export const TITLES: Readonly<Record<string, Both>> = {
  account: both('Votre compte', 'Your account', '계정'), desk: both('Vos réglages et votre bureau', 'Your settings and your Desktop', '설정과 바탕 화면'), profile: both('Votre profil', 'Your profile', '프로필'),
  blocked: both('Les personnes que vous avez bloquées', 'The people you blocked', '차단한 사람'), letters: both('Vos messages', 'Your messages', '메시지'), drafts: both('Vos brouillons', 'Your drafts', '초안'),
  folders: both('Vos dossiers', 'Your folders', '폴더'), invitations: both('Vos invitations', 'Your invitations', '초대'), dates: both('Votre calendrier', 'Your calendar', '일정'),
  files: both('Les fichiers que vous avez envoyés au babillard', 'The files you sent to the board',
    'BBS에 올린 파일'), posts: both('Vos publications dans les conférences', 'Your posts in the conferences', '게시판에 쓴 글'),
  talk: both('Vos lignes de clavardage', 'Your chat lines', '채팅 내용'), reports: both('Vos signalements', 'Your reports', '신고 내역'),
};
/** The name of each field that a person reads. */
export const LABELS: Readonly<Record<string, Both>> = {
  name: both('Nom', 'Name', '이름'), joined: both('Inscription', 'Joined', '가입'), lang: both('Langue', 'Language', '언어'),
  zone: both('Fuseau horaire', 'Time zone', '시간대'), device: both('Appareil', 'Device', '기기'),
  signedIn: both('Connexion', 'Signed in', '로그인'), seen: both('Dernière visite', 'Last seen', '마지막 접속'),
  ends: both('Fin', 'Ends', '종료'), starts: both('Début', 'Starts', '시작'), location: both('Lieu', 'Location', '위치'),
  about: both('À propos', 'About', '소개'), since: both('Membre depuis', 'Member since', '가입한 날'),
  place: both('Endroit', 'Place', '장소'), note: both('Note', 'Note', '메모'), from: both('De', 'From', '보낸 사람'), to: both('À', 'To', '받는 사람'),
  cc: both('Cc', 'Cc', '참조'), bcc: both('Cci', 'Bcc', '숨은 참조'), at: both('Date', 'Date', '날짜'),
  folder: both('Dossier', 'Folder', '폴더'), conference: both('Conférence', 'Conference', '게시판'), room: both('Salon', 'Room', '채팅방'),
  guests: both('Personnes invitées', 'Guests', '초대한 사람'), day: both('Jour', 'Day', '날짜'), by: both('Par', 'By', '작성자'),
  size: both('Taille (octets)', 'Size (bytes)', '크기(바이트)'), type: both('Type', 'Type', '형식'), files: both('Fichiers', 'Files', '파일'),
  number: both('Numéro', 'Number', '번호'), agent: both('Un agent est connecté depuis', 'An agent is connected since', '요원이 연결된 때'),
};
/** What the board calls a device, as sign/browser.ts writes it. */
export const DEVICES: Readonly<Record<string, Both>> = {
  'A computer': both('Un ordinateur', 'A computer', '컴퓨터'), 'A phone': both('Un téléphone', 'A phone', '휴대전화'), 'A tablet': both('Une tablette', 'A tablet', '태블릿'),
};
const SAY = {
  title: both('Copie de votre compte', 'Copy of your account', '계정 사본'),
  made: both('Cette copie a été faite le {at}.', 'This copy was made on {at}.', '사본을 만든 때: {at}.'),
  what: both('Elle contient ce que vous avez écrit et ce que vous avez reçu sur {board}.', 'It contains what you wrote and what you received on {board}.', '{board} 안에서 쓴 내용과 받은 내용이 들어 있습니다.'),
  program: both('Le fichier data.json contient les mêmes renseignements pour un programme, avec le détail de vos lectures et la place de vos fenêtres.',
    'The file data.json contains the same information for a program, with the detail of what you read and the places of your windows.',
      'data.json 파일에는 같은 정보가 프로그램용으로 들어 있습니다. 읽은 내역의 세부 정보와 창의 위치도 있습니다.'),
  attached: both('Vos fichiers sont dans le dossier « files ».', 'Your files are in the folder “files”.', '파일은 “files” 폴더에 있습니다.'),
  parts: both('Contenu', 'Contents', '차례'), none: both('Il n’y a rien dans cette partie.', 'There is nothing in this part.', '이 항목에는 아무것도 없습니다.'), noTitle: both('Sans titre', 'No title', '제목 없음'),
  gone: both('Ces fichiers ont été retirés du babillard pendant la préparation de la copie : ', 'These files were removed from the board while the copy was being made: ', '사본을 만드는 동안 BBS에서 사라진 파일: '),
} as const;
export type Said = keyof typeof SAY;
export const sayer = (lang: Lang) => (what: Said, values: Readonly<Record<string, string>> = {}): string => SAY[what][lang].replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');

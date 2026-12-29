// follows: simple
// The words of a member's own BBS in Korean.
import { iconPlace } from '../../kit/ground-name';
import type { Pack } from '../types';

const waiting = (n: number): string => `가입 신청 ${n}건`;

export const home: Pack['home'] = {
  THEME_NAMES: { reader: '기본', harbour: '항구', forest: '숲', brick: '벽돌', plum: '자두', sand: '모래', night: '밤' },
  ART_NAMES: { icon: '아이콘', harbour: '항구' },
  ENTRY_NAMES: { open: '모든 회원', ask: '신청한 회원', invite: '초대한 사람' },
  ENTRY_MORE: { open: '둘러본 다음 버튼 한 번으로 가입합니다.', ask: '이름이 보이고 신청마다 직접 답합니다.', invite: '추가한 사람만 BBS가 있다는 것을 압니다.' },
  DOOR: {
    site: '다른 웹사이트 열기',
    title: 'BBS', unread: '안 읽음', report: '신고', by: (name: string): string => `운영 ${name}`, loading: '여는 중…', again: '다시 시도',
    enter: '입장', join: '가입', look: '둘러보기', ask: '가입 신청', back: '신청 취소',
    waiting: '가입을 신청했습니다. 승낙을 받으면 이 BBS가 열립니다.', joined: (name: string): string => `“${name}” 회원이 되었습니다. 아이콘은 ${iconPlace()} 있습니다.`,
    sent: '가입을 신청했습니다.', taken: '신청을 취소했습니다.', visiting: '둘러보는 중입니다. 글은 이 BBS의 회원이 씁니다.', requests: waiting,
    waits: (n: number): string => `답을 기다리는 가입 신청이 ${n}건 있습니다.`, answer: '답하기…',
    gone: { NOT_FOUND: '더 이상 존재하지 않거나 열람할 수 없는 BBS입니다.', CLOSED: '들어갈 수 없는 BBS입니다.' },
  },
  MAKE: {
    title: '내 BBS 만들기', name: '이름', about: '환영 인사', entry: '들어올 사람', theme: '색', art: '포스터', icon: '아이콘', pick: '고르기…', make: '만들기', cancel: '취소',
    picture: '그림', choose: '그림 고르기…', remove: '빼기', type: 'PNG, JPEG, GIF, WebP 그림을 고르세요.', cutting: '그림을 준비하는 중…', sending: '그림을 올리는 중…',
    lost: '그림이 도착하지 않았습니다. 다시 고르세요.',
    noName: '이름을 입력하세요.', taken: 'BBS에서 이미 쓰는 이름입니다. 다른 이름을 고르세요.', yours: '내 BBS', made: (name: string): string => `“${name}” BBS가 열렸습니다. 아이콘은 ${iconPlace()} 있습니다.`,
  },
  EDIT: {
    title: (name: string): string => `${name} 꾸미기`, look: '모양', folders: '폴더', members: '회원', tabs: '이 BBS의 항목', save: '저장', cancel: '취소', close: '닫기', saved: '저장했습니다.',
    drop: '이 BBS 삭제…', loading: '읽는 중…', again: '다시 시도',
    list: '이 BBS의 폴더', none: '아직 폴더가 없습니다.', fresh: '새 폴더', one: '폴더', inside: '상위 폴더', first: '첫 창', add: '폴더 추가', keep: '폴더 저장', up: '위로', down: '아래로',
    remove: '없애기…', noName: '폴더 이름을 입력하세요.', added: (name: string): string => `“${name}” 폴더를 추가했습니다.`, moved: (name: string): string => `“${name}” 폴더를 옮겼습니다.`,
    removed: (name: string): string => `“${name}” 폴더를 없앴습니다.`,
    removing: (name: string): string => `“${name}” 폴더를 없앨까요?`, removeText: '안에 있던 글과 폴더는 한 단계 위로 올라갑니다. 삭제되는 것은 없습니다.', removeIt: '폴더 없애기', stay: '유지',
    shows: '보여 줄 내용', shelves: [['none', '폴더의 글'], ['stories', '공식 이야기'], ['ideas', '요원들의 이야기'], ['rewards', '보상'], ['events', '폴더의 일정']],
    full: '이 BBS에는 폴더를 더 만들 수 없습니다.', deep: '폴더는 세 단계까지 넣을 수 있습니다.', parent: '폴더를 자기 안에 넣을 수 없습니다.',
    entry: '들어올 사람', requests: '가입 신청', noRequest: '답을 기다리는 사람이 없습니다.', yes: '승낙', no: '거절', roles: '회원과 역할…', invites: '초대…',
    entered: (name: string): string => `${name} 님이 회원이 되었습니다.`, declined: (name: string): string => `${name} 님의 신청을 거절했습니다.`, late: '이미 답했거나 취소된 신청입니다.',
    opening: '모든 회원에게 열까요?', openWords: (n: number): string => `모든 회원이 이 BBS의 글을 전부 읽을 수 있게 됩니다.${n ? ` 답을 기다리는 가입 신청이 ${n}건 있습니다. 신청한 사람은 바로 가입됩니다.` : ''}`, openIt: '열기',
  },
  COMMUNITY: {
    title: '커뮤니티', count: (n: number): string => `BBS ${n}개`, open: 'BBS를 두 번 누르면 접속합니다', none: '아직 만들어진 BBS가 없습니다. 첫 BBS를 만들어 보세요.', fresh: '새 BBS',
    haveOne: '이미 만든 BBS가 있습니다', one: (name: string): string => `BBS는 회원마다 하나씩 만들 수 있습니다. 내 BBS는 “${name}”입니다.`, close: '닫기', openIt: '열기',
    view: '보기', icons: '아이콘', list: '목록', order: '정렬', orders: [['made', '최신순'], ['members', '회원 많은 순'], ['at', '최근 글순'], ['name', '이름순']],
    name: '이름', by: '운영', members: '회원', made: '만든 날', at: '최근 글',
  },
  PICK: { title: '아이콘 고르기', find: '찾기', use: '아이콘 쓰기', cancel: '취소' },
  BOARD: {
    title: '이 BBS 꾸미기', head: 'BBS', under: '이 색과 환영 인사는 모든 사람에게 보입니다.', theme: '색', words: '환영 인사', save: '저장', cancel: '취소', saved: 'BBS의 색과 환영 인사를 바꿨습니다.',
  },
};

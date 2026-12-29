// follows: simple
// The words of the Directory, of a profile and of the blocked people in Korean.
import type { Pack } from '../types';

export const people: Pack['people'] = {
  DIRECTORY: {
    title: '회원 명부', name: '이름', list: '이름 목록', show: '보기', all: '전체', people: '사람', online: '온라인', conferences: '게시판', homes: '회원 BBS',
    cancel: '취소', select: '선택', openRow: '열기',
    among: 'BBS', everybody: 'BBS 전체', nobodyIn: '이 BBS의 회원 가운데 명부에 올라온 사람이 없습니다.',
    picked: '고른 이름', remove: (name: string): string => `“${name}” 빼기`, removed: (name: string): string => `“${name}” 이름을 뺐습니다.`,
    looking: '찾는 중…', conference: '게시판', home: 'BBS', by: (name: string): string => `운영 ${name}`, here: '온라인', noChat: '채팅 불가', noChatSaid: '온라인, 채팅 불가',
    nobody: (typed: string): string => `명부에 “${typed}” 이름이 없습니다.`,
    noConference: (typed: string): string => `“${typed}” 이름의 게시판이 없습니다.`, noHome: (typed: string): string => `“${typed}” 이름의 BBS나 BBS를 만든 사람이 없습니다.`,
    nothing: (typed: string): string => `“${typed}” 검색과 맞는 이름이 없습니다.`,
    noPeople: '아직 명부에 올라온 사람이 없습니다.', noOnline: '지금 온라인 상태를 표시한 사람이 없습니다.', noConferences: '아직 열람할 수 있는 게시판이 없습니다.',
    noHomes: '아직 회원이 만든 BBS가 없습니다.', empty: '아직 이름이 없습니다.',
    count: (n: number, more: boolean): string => (n === 0 ? '이름 없음' : `이름 ${n}개${more ? ' 이상' : ''}`), again: '다시 시도',
  },
  PERSON: {
    title: '프로필', location: '위치', since: '가입한 날', now: '지금', chat: '채팅', online: '온라인', away: '온라인 아님', free: '가능', notFree: '불가',
    picture: (name: string): string => `${name} 님의 그림`, blocked: '차단함', write: '메시지 쓰기', invite: '초대…', block: '차단', unblock: '차단 해제', report: '신고…', edit: '내 프로필 편집',
    about: '소개',
    gone: '더 이상 회원이 아니거나 열람할 수 없는 프로필입니다.', close: '닫기',
    isBlocked: (name: string): string => `${name} 님을 차단했습니다. 이 사람의 메시지, 초대, 글, 채팅은 보이지 않습니다.`, isFree: (name: string): string => `${name} 님의 차단을 해제했습니다.`,
    areFree: (n: number): string => `${n}명의 차단을 해제했습니다.`,
  },
  PROFILE: {
    title: '내 프로필', member: (board: string): string => `회원 · ${board}`, name: '이름', location: '위치', about: '내 소개', choose: '그림 고르기…', take: '그림 빼기',
    cancel: '취소', save: '저장',
    mine: '내 그림', saving: '저장하는 중…', sending: '그림을 올리는 중…', saved: '프로필을 저장했습니다.', removed: '저장하면 그림이 빠집니다.',
    empty: '이름을 입력하세요.', type: 'PNG, JPEG, GIF, WebP 그림을 고르세요.', lost: '그림이 도착하지 않았습니다. 다시 고르세요.',
    unsaved: '내 프로필', unsavedText: '프로필을 바꾸고 저장하지 않았습니다.', keep: '계속 편집', discard: '버리기', again: '다시 시도',
  },
  BLOCKED: { title: '차단한 사람', list: '차단한 사람', name: '이름', since: '차단한 날', none: '차단한 사람이 없습니다.', unblock: '차단 해제', close: '닫기' },
  LISTED: { yes: '회원 명부에 올렸습니다.', no: '회원 명부에서 뺐습니다.' },
};

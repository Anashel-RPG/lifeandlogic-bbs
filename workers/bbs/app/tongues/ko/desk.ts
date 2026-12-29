// follows: simple
// The words of the Desktop, the Bulletin Boards window, Settings, Customize This Icon, Offline and Help in Korean.
import type { Pack } from '../types';

export const desk: Pack['desk'] = {
  LOOK_NAMES: { stripes: '줄무늬', office: '오피스', early: '초창기' },
  SET_NAMES: { workshop: '작업실', enamel: '에나멜', deepspace: '먼 우주', sodapop: '탄산음료', commands: '명령' },
  THING_NAMES: {
    mail: '메일함', board: '게시판', community: '커뮤니티', news: '소식', directory: '회원 명부', files: '자료실', chat: '공개 채팅', calendar: '일정', search: '찾기',
    session: '접속 현황', support: '도움 요청', help: '도움말', desktop: '홈 화면', 'make-home': '내 BBS 만들기',
  },
  SAY: {
    homeIcons: '홈 화면의 아이콘', objects: '바탕 화면의 아이콘', news: '공지', noneHere: '아직 공지가 없습니다.',
    page: (page: number, last: number): string => `${last}쪽 중 ${page}쪽`, previousIcons: '이전 아이콘', nextIcons: '다음 아이콘',
    moving: (name: string): string => `“${name}” 아이콘을 옮기는 중입니다. 화살표 키를 쓰거나 칸을 누른 다음 Enter 키를 누르세요. Escape 키를 누르면 제자리로 돌아갑니다.`,
    square: (col: number, row: number): string => `${col}열 ${row}행`,
    placed: (name: string): string => `“${name}” 아이콘을 새 자리에 놓았습니다.`, unmoved: (name: string): string => `“${name}” 아이콘이 제자리로 돌아왔습니다.`,
    first: '이 화면 크기에서 아이콘이 모두 처음 자리로 돌아왔습니다.',
    who: '이름', size: '크기', subject: '제목', at: '날짜',
    heldFiles: (n: string, one: boolean, more: boolean): string => (more ? `파일 ${n}개 이상` : one ? '파일 1개' : `파일 ${n}개`), heldFolders: (n: number): string => `폴더 ${n}개`,
    heldIcons: (n: number): string => `아이콘 ${n}개`,
    loading: '목록을 읽는 중…', again: '다시 시도', noNews: '아직 소식을 볼 수 없습니다.', noPosts: '소식을 받지 못했습니다.',
    visiting: '방문자로 둘러보는 중입니다. 공개 게시판, 소식, 찾기, 설정, 도움말은 누구나 쓸 수 있습니다. 나머지는 계정이 필요합니다.', signIn: '로그인', needs: '계정 필요', away: '다른 웹사이트 열기',
    files: (n: number): string => `첨부 파일 ${n}개`,
    added: (name: string): string => `“${name}” 바로가기를 바탕 화면에 놓았습니다.`,
    already: (name: string): string => `“${name}” 바로가기가 이미 바탕 화면에 있습니다.`,
    removed: (names: string): string => `바탕 화면에서 치웠습니다: ${names}. 원본은 있던 자리에 그대로 있습니다.`,
    noShortcut: { NOT_FOUND: '더 이상 존재하지 않거나 열람할 수 없는 항목입니다.', full: '바로가기를 더 만들 수 없습니다. 하나를 치운 다음 다시 시도하세요.' },
    notSaved: { TRY_AGAIN: 'BBS가 저장하지 못했습니다. 잠시 뒤에 다시 시도하세요.', OFFLINE: '오프라인 상태라 저장하지 못했습니다. 연결된 다음 다시 시도하세요.' },

    board: '게시판', kind: '게시판', top: '게시판과 채팅방', openOne: '게시판을 열면 글을 읽을 수 있습니다',
    private: '비공개', here: (n: number): string => `${n}명 있음`, noBoard: '게시판 목록을 받지 못했습니다.',

    iconGone: (name: string): string => `“${name}” 아이콘을 바탕 화면에서 치울까요?`, iconText: '이 BBS의 회원 자격은 그대로이고 아이콘은 다시 놓을 수 있습니다. BBS에서 탈퇴할 수도 있습니다.',
    iconOnly: '아이콘만 치우기', leaveToo: '이 BBS에서 탈퇴',

    settings: '설정', boardSettings: 'BBS 설정', thisDevice: '이 기기',
    icons: '아이콘', look: '모양', remember: '창의 크기와 위치 기억', single: '아이콘과 줄을 한 번 눌러 열기', autoplay: '소리와 영상을 열면 바로 재생', ownLook: '모든 BBS에서 내 색 유지',
    deskIcons: '아이콘 꾸미기…', restore: '창 위치 초기화', more: '설정 더 보기…', back: '뒤로', cancel: '취소', save: '저장', saved: '설정을 저장했습니다.', saving: '저장하는 중…',
    unsaved: '이 창에서 바꾼 항목이 저장되지 않았습니다.',
    lang: '언어', langHint: '창, 이메일, 날짜에 쓰입니다. 고른 언어로 BBS가 다시 열립니다.', textSize: '글자 크기',
    zone: '시간대', ownZone: '이 기기의 시간대',
    sound: '메시지가 오면 소리 내기', listed: '회원 명부에 올리기',
    online: '온라인 상태 표시', chat: '회원의 비공개 채팅 초대 받기(“온라인 상태 표시” 필요)',
    copyOf: '내 계정 사본…', leave: '내 계정 삭제…', visitor: '모양과 아이콘은 이 기기에만 남습니다. 계정이 있으면 모든 컴퓨터에서 같은 설정을 씁니다.',

    change: '아이콘 꾸미기', item: '아이콘', find: '찾기', hint: '이름 또는 종류', drawings: '그림', nothing: '찾은 결과가 없습니다.',
    pages: (count: number, page: number, last: number): string => `아이콘 ${count}개 · ${last}쪽 중 ${page}쪽`,
    previous: '이전', next: '다음', original: '원래 그림', use: '아이콘 쓰기',
    updated: (name: string, drawing: string): string => `“${name}” 아이콘 변경 · ${drawing}`,

    offline: '오프라인', connection: '연결', isOnline: '온라인', isOffline: '오프라인', noAnswer: '오프라인. BBS가 응답하지 않습니다.', byChoice: '직접 고른 오프라인',
    waiting: (n: number): string => `대기 중인 메시지 ${n}개`,
    explain: '오프라인에서 쓴 답장은 다음에 연결될 때까지 여기에서 기다립니다.',
    work: '오프라인으로 작업', connect: '연결하고 보내기', check: '연결 확인',
    queue: '대기 중인 메시지', to: '받는 사람', state: '상태', noTitle: '(제목 없음)', openIt: '메시지 열기',
    states: { waiting: '대기 중', leaving: '보내는 중', returned: '돌아옴' },
    returned: '돌아온 메시지는 내용 전체가 담긴 초안으로 열립니다. 고쳐서 다시 보내거나 버리세요.',
    stillOff: 'BBS가 아직 응답하지 않습니다. 메시지는 여기에서 기다립니다.',

    help: '도움말', keys: '키', keysText: '입력 중이 아닐 때 다음 글자 키를 누르세요. 목록에서는 첫 글자로 줄을 찾을 수도 있고 이때는 줄이 우선합니다.',
    lists: '목록에서는 화살표 키로 옮기고 스페이스 바로 고르고 Enter 키로 엽니다. Tab 키는 다음 항목으로 갑니다. Escape 키는 메뉴나 창을 닫고 있던 자리로 돌아갑니다.',
    letters: '글자 단축키', key: '키', act: '하는 일',
  },
};

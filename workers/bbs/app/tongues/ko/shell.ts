// follows: simple
// The words of the shell in Korean: the commands, the menus and the windows.
import type { Pack } from '../types';

export const shell: Pack['shell'] = {
  WORDS: {
    desktop: '홈 화면', mail: '메일함', files: '자료실', search: '찾기…', close: '창 닫기', open: '열기',
    'new-folder': '새 폴더…', 'new-conference': '새 게시판…', announce: '새 공지…',
    attach: '파일 첨부…', download: '내려받기', export: '내 계정 사본…', leave: '내 계정 삭제…', 'sign-out': '로그아웃', login: '로그인…',
    undo: '실행 취소', redo: '다시 실행', select: '모두 선택', copy: '복사', delete: '삭제', restore: '복원', move: '폴더로 옮기기…',
    compose: '새 메시지', reply: '답장', 'reply-sender': '보낸 사람에게 답장', 'reply-conference': '게시판에 답글', 'reply-all': '전체 답장', quote: '인용하여 답장', forward: '전달',
    send: '보내기', unsend: '보내기 취소', 'save-draft': '초안 저장', keep: '초안 보관하고 닫기', discard: '초안 버리기', flag: '안 읽음으로 표시', 'read-all': '모두 읽음으로 표시',
    next: '다음 안 읽은 항목', 'next-thread': '스레드의 다음 글', 'prev-thread': '스레드의 이전 글', history: '이력', report: '신고…',
    board: '게시판', community: '커뮤니티', post: '새 글', about: '게시판 정보', access: '권한', shortcut: '바탕 화면에 추가', 'leave-conference': '이 게시판에서 나가기…',
    approve: '승인', refuse: '거절…', remove: '내리기…',
    'make-home': '내 BBS 만들기…', 'open-home': '내 BBS 열기', 'edit-home': '내 BBS 꾸미기…', 'edit-this-home': '이 BBS 꾸미기…', 'join-home': '이 BBS에 가입', 'edit-board': '이 BBS 전체 꾸미기…',
    directory: '회원 명부', chat: '공개 채팅', 'new-room': '새 채팅방…', invite: '채팅에 초대…', accept: '수락', maybe: '미정', decline: '거절', 'leave-room': '채팅방 나가기',
    profile: '내 프로필', settings: '설정', block: '차단', unblock: '차단 해제', blocked: '차단한 사람', listed: '회원 명부에 올리기', reports: '내 신고 내역',
    session: '접속 현황', 'end-session': '이 기기 로그아웃',
    offline: '오프라인',
    console: '운영자 콘솔', members: '회원', log: '기록', telemetry: '텔레메트리', notice: '모두에게 알림…', suspend: '이용 정지…', unsuspend: '이용 정지 또는 금지 해제…',
    calendar: '일정', 'new-date': '새 행사…', today: '오늘로 이동', day: '일 보기', week: '주 보기', month: '월 보기', icons: '아이콘 꾸미기…', 'move-icon': '아이콘 옮기기', 'icons-back': '아이콘 제자리로',
    sort: '정렬', tile: '창 나란히 놓기',
    stack: '창 겹쳐 놓기', arrange: '창 정리', cycle: '다음 창',
    'move-window': '창 옮기기', 'size-window': '창 크기 조절', zoom: '창 확대', min: '창 최소화', shade: '창 말아 올리기', 'restore-positions': '창 위치 초기화',
    'letter-keys': '글자 단축키', menus: '메뉴로 이동', help: '도움말', guide: '사용 설명서', sysop: '도움 요청',
  },
  MENUS: { file: '파일', edit: '편집', message: '메시지', board: '게시판', service: '서비스', view: '보기', window: '창', help: '도움말' },
  SAY: {
    menus: '메뉴', back: '뒤로', menu: '메뉴', palette: '떠 있는 명령 모음', movePalette: '화살표 키로 명령 모음 옮기기', windowMenu: '창 메뉴',
    close: '닫기', minimize: '최소화', maximize: '최대화', zoom: '확대', back1: '이전 크기로', collapse: '접기', expand: '펼치기',
    divider: '아이콘 영역의 높이',
    opened: (title: string): string => `“${title}” 창이 열렸습니다.`,
    waiting: '여는 중…',
    failed: '창을 열지 못했습니다. 창을 닫고 다시 시도하세요.',
    noScreen: '사용할 수 없는 창입니다.',
    unavailable: (name: string): string => `“${name}” 명령은 여기에서 쓸 수 없습니다.`,
    moving: '화살표 키로 창을 옮기세요. Enter 키를 누르면 자리가 정해지고 Escape 키를 누르면 되돌아갑니다.',
    sizing: '화살표 키로 창 크기를 바꾸세요. Enter 키를 누르면 크기가 정해지고 Escape 키를 누르면 되돌아갑니다.',
    kept: '정했습니다.', given: '창이 있던 자리로 돌아왔습니다.',
    tiled: '창을 나란히 놓았습니다.', stacked: '창을 겹쳐 놓았습니다.', arranged: '창을 정리했습니다.', restored: '창이 처음 크기와 자리로 돌아왔습니다.',
    copied: '클립보드에 복사했습니다.', copyRefused: '브라우저가 복사를 허용하지 않았습니다. 브라우저의 복사 단축키를 쓰세요.', selected: '전체 내용을 선택했습니다.',
    keysOn: '글자 단축키를 켰습니다.', keysOff: '글자 단축키를 껐습니다.',
    release: 'BBS의 새 버전이 준비되었습니다. 열려 있던 창과 쓰던 내용은 다시 나타납니다.', load: '지금 불러오기', later: '나중에',
    leave: {
      title: '지금 로그아웃할까요?', stay: '머무르기', go: '로그아웃하고 삭제',
      owed: ({ messages, drafts }): string => {
        const all = ([[messages, '메시지'], [drafts, '초안']] as const).filter(([n]) => n > 0).map(([n, word]) => `${word} ${n}개`);
        return `이 기기에서 아직 보내지 못한 것이 있습니다: ${all.join(', ')}. 지금 로그아웃하면 삭제됩니다.`;
      },
      failed: (why: string): string => `아직 로그인된 상태입니다. ${why}`,
    },
    onlyHere: (n: number): string => `이 브라우저는 내용을 보관하지 않아 메시지 ${n}개가 이 페이지에서 기다립니다. 모두 전송될 때까지 페이지를 열어 두세요.`,
    signedOut: '이 기기에서 로그아웃했습니다.', signIn: '로그인',
    lostMessages: (n: number): string => `이 기기에서 보내지 못한 메시지 ${n}개를 지웠습니다.`,
    lastWords: { saved: '입력하던 내용은 초안에 있습니다.', lost: '마지막에 입력한 내용은 저장되지 않았습니다.' },
    outSilent: '이 기기에서 로그아웃했습니다. BBS가 응답하지 않습니다. 연결을 확인한 다음 다시 시도하세요.',
    skip: '열린 창으로 건너뛰기', mail: (n: number): string => `새 메시지가 왔습니다. 안 읽은 메시지 ${n}개.`,
    mailFrom: (who: string, subject: string): string => `${who} 님의 새 메시지: ${subject}`, offline: '오프라인', offlineLong: '오프라인 상태입니다. 열려 있던 것은 읽을 수 있습니다. 쓴 내용은 여기에서 기다립니다.',
    cannot: 'BBS가 응답하지 않습니다',
    notice: '운영자의 알림', gotIt: '알림 닫기', silent: 'BBS가 응답하지 않습니다. 연결을 확인한 다음 다시 시도하세요.', again: '다시 시도',
  },
};

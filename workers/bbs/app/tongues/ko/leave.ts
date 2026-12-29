// follows: simple
// The words of the copy of the account, of its end and of the receipt, in Korean.
import { number } from '../../kit/words';
import type { Pack } from '../types';

export const leave: Pack['leave'] = {
  COPY: {
    title: '내 계정 사본', head: '계정 사본',
    what: '프로필, 메시지, 글, 채팅, 일정, 파일이 담긴 ZIP 파일 하나입니다. 사람은 index.html 파일로 읽고 프로그램은 data.json 파일을 읽습니다.',
    make: '사본 만들기', again: '새 사본 만들기', download: '사본 내려받기', close: '닫기',
    making: 'BBS가 사본을 만드는 중입니다.', wait: '이 창은 닫아도 됩니다. 사본이 준비되면 이메일로 알립니다.',
    ready: '사본이 준비되었습니다.', made: '만든 때', size: '크기', until: '보관 기한',
    failed: 'BBS가 사본을 완성하지 못했습니다. 새 사본을 만드세요.',
  },
  RECENT: { text: '로그인한 지 12시간이 넘었습니다. 이메일로 새 링크를 받은 다음 이 창으로 돌아오세요.', act: '새 링크 받기' },
  LEAVE: {
    title: '내 계정 삭제', head: '계정 삭제',
    goes: '바로 삭제되는 것', stays: '남는 것',
    gone: ['이메일 주소, 프로필, 설정', '메일함, 초안, 폴더, 파일', '글의 본문, 채팅 내용, 일정'],
    kept: ['다른 사람이 받은 개인 메시지. 보낸 사람은 “탈퇴한 회원”으로 표시됩니다', '직접 만든 게시판이나 채팅방과 그 이름',
      '답글이 있는 글의 자리. “작성자가 내린 글”로 표시됩니다',
      '번호와 날짜가 적힌 확인서', '운영자의 기록과 악용 방지용 집계. 이름 없이 번호나 지문값만 남습니다',
      '활동했던 곳에 남는 계정 번호. 이름은 없습니다', '신고 번호와 그 결정과 이유. 이름은 없습니다',
      '법에 따라 봉인된 항목. 법정 기한까지 남습니다', '지난 밤들의 안전 사본. 길어도 30일 동안 남습니다'],
    copy: '내 계정 사본…', offer: '남겨 두고 싶은 것이 있으면 먼저 계정 사본을 받으세요.', cancel: '취소', next: '계속',
    last: '되돌릴 수 없습니다', ask: (name: string): string => `이 계정을 삭제하고 모든 세션을 닫으려면 “${name}” 이름을 입력하세요.`, sure: '계정 이름', act: '내 계정 삭제',
    wrong: (name: string): string => `계정 이름과 다릅니다. “${name}” 이름을 입력하세요.`, working: '계정을 삭제하는 중…', back: '돌아가기',
  },
  RECEIPT: {
    title: '확인서', head: (n: string): string => `확인서 ${n}`, keep: '이 번호를 보관하세요. 계정이 없어도 이 번호로 이 페이지를 다시 열 수 있습니다.',
    asked: '신청', ended: '1차 확인 완료', still: 'BBS가 저장소를 하나씩 확인하는 중입니다.', again: '2차 확인', done: '완료',
    store: '저장소', removed: '삭제됨', left: '남아 있음', visited: '확인함', notYet: '아직',
    waiting: (places: number): string => `${number(places)}곳 확인 대기 중`,
    some: (removed: number, left: number): string => `${number(removed)}, 남은 것 ${number(left)}`,
    stays: '남는 것', until: '기한',
    none: '이 번호의 확인서가 없습니다. 번호를 확인하고 다시 시도하세요.', field: '확인서 번호', open: '열기', close: '닫기',
    order: (n: number): string => `저장소 ${number(n)}곳, 확인한 순서`, total: (n: number): string => `${number(n)}개 삭제됨`,
  },
  STORES: {
    account: '내 계정', prints: '이메일 주소의 지문값', files: '내 파일', 'letters-files': '메시지의 파일', conferences: '게시판', rooms: '채팅방',
    agent: '연결된 요원', people: '다른 회원의 메일함', directory: '회원 명부', words: '찾기', desk: '신고 내역', exports: '계정 사본',
  },
  STAYS: {
    letters: '다른 사람이 받은 개인 메시지. 보낸 사람은 “탈퇴한 회원”으로 표시됩니다', opened: '직접 만든 게시판과 채팅방과 그 이름',
    'answered-posts': '답글이 있는 글의 자리. 본문과 이름은 없습니다',
    receipt: '이 확인서의 번호와 날짜와 개수',
    log: '운영자의 기록. 이름 없이 번호만 남습니다', counts: '악용 방지용 집계. 이름 없이 지문값만 남습니다', barred: '운영자가 이용을 금지한 주소의 지문값',
    'account-number': '확인한 곳에 남는 계정 번호. 이름은 없습니다', reports: '신고 번호와 그 결정과 이유. 이름은 없습니다',
    'sealed-for-the-law': '법에 따라 봉인된 항목', copies: '지난 밤들의 안전 사본', 'visit-list': '2차 확인을 할 곳의 목록',
  },
  UNTIL: {
    reader: '받은 사람이 삭제할 때까지', 'its-end': '항목마다 정해진 때까지', conference: '게시판이 없어질 때까지', 'no-end': '기한 없음', 'days-31': '최대 31일', operator: '운영자가 이용 금지를 풀 때까지',
    'legal-end': '법정 기한까지', 'days-30': '최대 30일',
    'second-visit': '2차 확인이 끝날 때까지',
  },
};

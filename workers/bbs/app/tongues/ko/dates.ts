// follows: simple
// The words of the Calendar and of an event in Korean.
import type { Pack } from '../types';

const wrong = {
  title: '행사 제목을 입력하세요.', day: '날짜를 고르세요.', starts: '시작 시간을 고르세요.', last: '마지막 날을 고르세요. 첫날보다 앞설 수 없습니다.', ends: '종료 시간을 고르세요. 시작 시간보다 앞설 수 없습니다.',
  gone: '취소되었거나 더 이상 열람할 수 없는 행사입니다.',
} as const;

export const dates: Pack['dates'] = {
  W: {
    calendar: '일정', titled: (month: string): string => `일정 • ${month}`, of: (name: string, month: string): string => `${name} 일정 • ${month}`, week: '주', day: '일', month: '월', scales: '일, 주, 월 보기', time: '시간', noon: '정오',
    wholeDay: '종일',
    theirTime: (place: string): string => `${place} 시간`, foot: '행사를 고르면 자세한 내용이 보입니다', shown: '행사를 다시 누르면 자세한 내용이 닫힙니다',
    today: '오늘', before: { day: '전날', week: '지난주', month: '지난달' }, after: { day: '다음 날', week: '다음 주', month: '다음 달' }, add: '새 행사', open: '열기',
    nothing: '예정된 행사가 없습니다.', hint: '행사를 고르면 시간, 장소, 작성자, 메모가 보입니다.', held: (n: number): string => (n ? `, 행사 ${n}개` : ''),
    others: (n: number): string => `${n}개 더`,
    othersOn: (n: number, day: string): string => `${day} 행사 ${n}개 더. 이 날짜 열기.`,
    empty: '이번 주에는 예정된 행사가 없습니다.', isToday: ' (오늘)', goesOn: '계속', by: (name: string): string => `작성자 ${name}`, to: '~',
    there: (when: string, name: string, place: string): string => `${name} 님 쪽 시간으로 ${when} (${place} 시간)`,
    fresh: '새 행사', one: '행사', title: '제목', place: '장소', note: '메모', on: '날짜', starts: '시작', until: '마지막 날', ends: '종료', whole: '종일', colour: '색',
    colours: ['초록', '분홍', '노랑', '파랑', '보라'],
    calendarOf: '일정', mine: '내 일정', sharedHint: '이 게시판을 읽는 모든 사람에게 행사가 보입니다.', guests: '초대',
    guestsHint: '이름 전체를 입력하고 Enter 키를 누르거나 목록에서 고르세요. 초대받은 사람은 메시지를 받고 그 안에서 답합니다.',
    people: '이름이 같은 사람', nobody: (name: string): string => `명부에 “${name}” 이름이 없습니다. 이름을 확인하세요.`,
    several: (name: string): string => `“${name}” 이름에 맞는 사람을 목록에서 고르세요.`, yourself: '자기 행사에는 초대가 필요 없습니다. 자기 이름을 빼세요.',
    zoneNote: (place: string): string => `${place} 시간을 기준으로 표시합니다.`,
    save: '저장', saving: '저장하는 중…', saved: (title: string): string => `“${title}” 행사를 일정에 넣었습니다.`, close: '닫기', cancel: '행사 취소…', author: '작성자', when: '일시',
    theirs: '작성자 쪽 시간', answers: '초대한 사람', answer: '내 답', shared: '게시판',
    sure: '이 행사를 취소할까요?', sureText: (title: string, guests: number): string =>
      (guests ? `“${title}” 행사가 일정에서 사라지고 초대한 모든 사람에게 취소를 알립니다.` : `“${title}” 행사가 일정에서 사라집니다.`), goBack: '행사 유지', yesCancel: '행사 취소',
    cancelled: (title: string): string => `“${title}” 행사를 취소했습니다.`, unsaved: '저장하지 않고 나갈까요?', unsavedText: '이 행사에서 바꾼 내용이 저장되지 않았습니다.', stay: '돌아가기',
    leave: '저장 안 함',
    wrongTitle: wrong.title, wrongDay: wrong.day, wrongStarts: wrong.starts, wrongLast: wrong.last,
    wrongEnds: wrong.ends,
    accept: '수락', maybe: '미정', decline: '거절', loading: '행사를 여는 중…', gone: wrong.gone, invitation: '초대',
    answered: { yes: '수락했습니다. 행사가 일정에 들어갔습니다.', maybe: '미정이라고 답했습니다. 행사는 일정에 없습니다.', no: '거절했습니다. 행사는 일정에 없습니다.' },
  },
  ANSWERED: { waiting: '아직 답 없음', yes: '수락', no: '거절', maybe: '미정' },
  REFUSED: {
    title: wrong.title, day: wrong.day, starts: wrong.starts, ends: '행사는 시작한 뒤에 끝나야 하고 100일까지 이어질 수 있습니다. 끝나는 때를 다시 고르세요.',
    invite: '한 행사에는 50명까지 초대할 수 있습니다. 이름을 몇 개 빼세요.',
    who: '초대할 수 없는 사람이 있습니다. 이름을 확인하세요.', conference: '이 게시판의 일정에는 쓸 수 없습니다. 다른 일정을 고르세요.',
    full: '이 일정이 가득 찼습니다. 먼저 지난 행사를 몇 개 취소하세요.', NOT_FOUND: wrong.gone,
  },
};

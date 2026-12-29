// follows: simple
// The words of the chat rooms in Korean.
import type { Pack } from '../types';

export const chat: Pack['chat'] = {
  CHAT: {
    main: '공개 채팅', room: '채팅방', here: '참여자', andMore: (n: number): string => `외 ${n}명`,
    invite: '초대…', newRoom: '새 채팅방…', leave: '나가기…', send: '보내기', type: '할 말을 입력하세요', field: '채팅 입력', talk: '대화', rooms: '다른 채팅방',
    columns: { name: '채팅방', about: '소개', here: '인원' }, privateRoom: '비공개 채팅방', publicRoom: '공개 채팅방',
    waiting: '전송 대기 중', older: '이전 대화', report: '신고…', show: '보기',
    hidden: (n: number): string => `차단한 사람의 대화 ${n}줄을 숨겼습니다.`,
    gone: (n: number): string => `대화 ${n}줄이 내려졌습니다.`,
    came: (names: string): string => `${names} 님이 들어왔습니다.`, left: (names: string): string => `${names} 님이 나갔습니다.`,
    people: (n: number): string => `회원 ${n}명`,
    fresh: (n: number): string => `새 대화 ${n}줄`,
    empty: '아직 대화가 없습니다.',
    offline: '오프라인 상태입니다. 다시 연결되면 채팅이 열립니다.', over: '더 이상 이 채팅방에 들어갈 수 없습니다. 화면에 남은 대화는 읽을 수 있습니다.',
    none: '존재하지 않거나 들어갈 수 없는 채팅방입니다.',
    full: '지금은 채팅방이 가득 찼습니다. 잠시 뒤에 다시 시도하세요.', remove: '없애기…', and: '및',
    waits: (n: number): string => `기다리는 초대 ${n}건`,
    returned: (why: string): string => `보내지 못한 내용을 입력 칸에 되돌려 놓았습니다. ${why}`, retry: '다시 시도',
    leaveTitle: '채팅방 나가기', leaveText: (name: string): string => `“${name}” 채팅방에서 나갈까요? 다시 들어오려면 새 초대가 필요합니다.`, leaveYes: '나가기', stay: '머무르기',
    removeTitle: '채팅방 없애기', removeText: (name: string): string => `“${name}” 채팅방과 그 안의 모든 대화를 없앨까요? 모든 사람에게서 사라지고 되돌릴 수 없습니다.`,
    removeYes: '없애기', keep: '유지',
    unsent: { title: '보내지 않고 나갈까요?', text: '이 창에 입력한 내용을 보내지 않았습니다.', leave: '보내지 않음' },
  },
  PEOPLE: {
    title: '접속 중인 회원', to: '초대할 곳', fresh: '새 비공개 채팅', list: '온라인 회원', columns: { name: '이름', state: '채팅' },
    inRoom: '채팅방에 있음', available: '가능', invited: '초대함', refused: '불가', empty: '지금 채팅할 수 있는 다른 온라인 회원이 없습니다.',
    again: '새로 고침', invite: '초대', close: '닫기', choose: '목록에서 한 명 이상 고르세요.', already: '고른 사람들은 이미 채팅방에 있습니다.',
    sent: (n: number): string => (n === 1 ? '초대를 보냈습니다.' : `초대 ${n}건을 보냈습니다.`), some: '지금 초대를 받지 않는 사람이 있습니다. 누구인지는 목록에 나옵니다.',
    refusedNew: '고른 사람 가운데 지금 초대를 받지 않는 사람이 있어 아무것도 보내지 않았습니다.',
  },
  INVITED: {
    title: '채팅 초대', text: ' 님이 이 채팅방에 초대했습니다.', says: (who: string, room: string): string => `${who} 님이 “${room}” 채팅방에 초대했습니다.`, accept: '수락',
    decline: '거절', later: '나중에',
    quiet: '거절해도 채팅방에는 알리지 않습니다.', more: (n: number): string => `기다리는 초대가 ${n}건 더 있습니다.`,
    ended: '이미 끝난 초대입니다.', none: '기다리는 초대가 없습니다.',
  },
  NEW: {
    title: '새 채팅방', name: '이름', about: '소개', aboutHint: '어떤 이야기를 나누는지 한 문장으로 쓰세요.', hidden: '비공개: 초대한 사람만 들어올 수 있습니다.',
    create: '만들기', cancel: '취소',
    empty: '채팅방 이름을 입력하세요.', slow: '오늘 채팅방을 많이 열었습니다. 내일 다시 시도하세요.',
  },
};

// follows: simple
// The words of the three folders of the portal, and of the window where a member connects an agent, in Korean.
import { hello } from '../../kit/store';
import { josa } from '../josa';
import type { Pack } from '../types';

/** What people call the portal. The settings of the place say it. */
const site = (): string => hello.get()?.board.portal?.name ?? '포털';
const MARKED = { yes: '예', no: '아니요', up: '추천함' } as const;
const ended = '요원 연결이 끊어졌습니다.', gone = '더 이상 이곳에 없는 파일입니다.';
const terms = (): string => `${site()} 약관이 새로 바뀌었습니다. 그곳에서 동의한 다음 투표하세요.`;
const refused = (): string => `${josa(site(), '이')} 이 투표를 받지 않았습니다.`;

export const portal: Pack['portal'] = {
  SHELF: {
    stories: { ask: { question: '이 사건을 조사할까요?', yes: '예, 조사합니다', no: '아니요, 넘어갑니다', shortYes: '예, 조사', shortNo: '아니요' }, like: '', none: '아직 이야기가 없습니다',
      foot: '각 이야기 끝에 나오는 소문은 허구입니다.', ways: ['room', 'list', 'map'], whole: false },
    ideas: { ask: null, like: '이 이야기가 마음에 드나요?', none: '아직 이야기가 없습니다', foot: '', ways: ['list', 'map', 'pictures'], whole: false },
    rewards: { ask: null, like: '이 보상을 받고 싶나요?', none: '아직 보상이 없습니다', foot: '', ways: ['pictures', 'list'], whole: true },
  },
  WAYS: { room: '영사기', list: '목록', map: '지도', pictures: '그림' },
  MARKED,
  FILES: {
    region: '파일', view: '보기', order: '순서', most: '득표순', named: '이름순', left: '투표 안 한 파일', filter: '필터', pictures: '그림', picture: (n: number): string => `그림 ${n}`,
    filesOf: (name: string): string => `“${name}” 폴더의 파일`, count: (n: number): string => `파일 ${n}개`, toVote: (n: number): string => `투표할 파일 ${n}개`, all: '모든 파일에 투표했습니다',
    connect: '요원 연결', agent: '내 요원', noMatch: '맞는 파일이 없습니다.', back: '파일로 돌아가기', by: (name: string): string => `작성 ${name}`,
    sources: '출처', credits: (n: number): string => `그림 저작자 (${n})`, opening: '여는 중…', again: '다시 시도',
    one: '파일마다 요원 한 명이 한 표씩 투표합니다', oneUp: '파일마다 요원 한 명이 한 번씩 추천합니다',
  },
  VOTE: {
    yourVote: (way): string => `, 내 투표: ${MARKED[way]}`, none: '아직 투표 없음', yesNo: (yes: number, no: number): string => `예 ${yes}, 아니요 ${no}`, ups: (n: number): string => `추천 ${n}개`,
    said: (yes: number, all: number): string => `요원 ${all}명 중 ${yes}명이 “예”라고 답했습니다`, up: '추천', upped: '추천함',
    saidYes: '“예”라고 답했습니다.', saidNo: '“아니요”라고 답했습니다.', saidUp: '추천했습니다.', change: '투표 바꾸기', remove: '추천 취소', next: '다음 투표', every: '모든 파일에 투표했습니다.',
    done: (name: string, way): string => (way === 'yes' ? `“${name}” 파일에 “예”라고 답했습니다.` : way === 'no' ? `“${name}” 파일에 “아니요”라고 답했습니다.` : way ? `“${name}” 파일을 추천했습니다.`
      : `“${name}” 파일의 추천을 취소했습니다.`),
    maybe: '투표가 집계되었을 수도 있습니다.', get silent() { return `${josa(site(), '이')} 응답하지 않았습니다. 투표가 집계되었을 수도 있습니다.`; }, check: '다시 확인', counted: '투표가 집계되었습니다.',
    notCounted: '투표가 집계되지 않았습니다. 다시 투표하세요.',
    get terms() { return terms(); }, termsLink: '약관 읽기', get refused() { return refused(); }, ended,
    gone, get unread() { return `${josa(site(), '이')} 내 투표 내용을 알려 주지 않았습니다.`; },
  },
  WHY: {
    get portal() { return `${josa(site(), '은')} 지금 닫혀 있습니다. 나중에 다시 시도하세요.`; }, get terms() { return terms(); }, get refused() { return refused(); }, agent: ended, file: gone,
    get TRY_AGAIN() { return `${josa(site(), '이')} 응답하지 않았습니다. 잠시 뒤에 다시 시도하세요.`; }, limit: '짧은 시간에 너무 많이 투표했습니다. 1분 뒤에 다시 시도하세요.',
    shelf: '이 폴더에 보이는 내용이 바뀌었습니다. 다시 여세요.',
  },
  FILM: { watch: (time: string): string => `영상 보기, ${time}`, play: '재생', pause: '일시 정지', again: '다시 보기', close: '닫기', source: (kind: string): string => `출처 (${kind}): `,
    picture: '그림: ' },
  AGENT: {
    title: '내 요원', connect: '요원 연결', get head() { return `이곳과 ${site()} 투표를 하나로`; }, steam: 'Steam으로 한 번 로그인하세요. 예전에 한 투표도 함께 옵니다.', here: '이곳의 계정: ',
    get keeps() { return `이메일 주소는 ${site()} 쪽에 보내지 않습니다. Steam 계정은 이곳에 보관하지 않습니다.`; }, go: 'Steam으로 로그인', get leaving() { return `${josa(site(), '을')} 여는 중…`; }, cancel: '취소', close: '닫기',
    since: (day: string): string => `${day}부터 연결됨`, end: '연결 끊기', stays: '투표는 요원에게 그대로 남습니다.', ending: '연결을 끊는 중…', ended: '요원 연결을 끊었습니다.',
    coming: '요원을 연결하는 중…', reading: '읽는 중…', again: '다시 시도',
    came: '요원이 연결되었습니다.', earlier: (n: number): string => (n > 0 ? `요원이 연결되었습니다. 예전 투표 ${n}개도 함께 왔습니다.` : '요원이 연결되었습니다.'),
    stopped: '연결된 요원이 없습니다.',
    late: '시간이 너무 오래 걸렸거나 다른 창에서 시작한 연결입니다. 폴더에서 다시 연결하세요.', get silent() { return `${josa(site(), '이')} 응답하지 않았습니다.`; },
  },
};

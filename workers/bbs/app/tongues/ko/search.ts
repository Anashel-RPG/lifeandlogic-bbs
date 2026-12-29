// follows: simple
// The words of the search in Korean.
import type { Pack } from '../types';

export const search: Pack['search'] = {
  SAY: {
    find: '찾기', results: '찾은 결과',
    word: '찾을 말', where: '찾을 곳',
    about: '제목과 본문, 파일의 이름과 설명에서 찾습니다. 악센트와 대소문자는 구분하지 않습니다.',
    aboutVisitor: '방문자에게 열린 게시판에서 찾습니다. 메일함과 다른 게시판에서도 찾으려면 로그인하세요.',
    cancel: '취소', search: '찾기',
    noWord: '찾을 말을 입력하세요.',
    all: '전체', mail: '내 메일함', conferences: '게시판', files: '파일',
    here: (name: string): string => `“${name}” 및 그 안의 게시판`,
    name: '이름', location: '위치', subject: '제목', date: '날짜',
    nothing: '찾은 결과가 없습니다. 입력한 말을 확인하거나 다른 곳에서 찾아보세요.',
    waiting: '찾는 중…',
    first: (n: number): string => `가장 새로운 결과 ${n}개입니다. 범위를 좁히려면 단어를 더하세요.`,
    late: 'BBS의 일부가 제때 응답하지 않아 빠진 결과가 있을 수 있습니다. 잠시 뒤에 다시 찾아보세요.',
    count: (n: number): string => (n === 0 ? '찾은 결과가 없습니다.' : `결과 ${n}개.`),
    previous: '이전 결과', next: '다음 결과',
    at: (i: number, n: number, place: string): string => `${n}개 중 ${i}번째 · ${place}`,
    file: '파일',
  },
};

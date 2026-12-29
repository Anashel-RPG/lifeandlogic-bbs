// follows: simple
// The words around the User Guide in Korean.
import type { Pack } from '../types';

export const guide: Pack['guide'] = {
  GUIDE: {
    pdf: 'PDF 내려받기', opening: '사용 설명서를 여는 중… ', failed: '사용 설명서를 열지 못했습니다. 다시 시도하거나 사본을 저장하세요. ',
    back: '이전 쪽', next: '다음 쪽', contents: '차례', contentsShort: '차례', index: '찾아보기', cover: '표지', goTo: '쪽 이동', title: '사용 설명서',
    return: '보던 쪽으로', close: '닫기', at: (n: number, all: number, title: string): string => `${all}쪽 중 ${n}쪽 · ${title}`,
  },
};

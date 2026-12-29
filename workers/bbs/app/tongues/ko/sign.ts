// follows: simple
// The words of Session Status in Korean.
import type { Pack } from '../types';

export const sign: Pack['sign'] = {
  SESSION: {
    title: '접속 현황', table: '내 접속', heads: ['항목', '상태'],
    account: '계정', connection: '연결', here: '이 탭에서 보낸 시간', waiting: '전송 대기 메시지', unread: '안 읽은 메시지', storage: '저장 공간',
    online: '온라인', offline: '오프라인', chosen: '오프라인으로 작업 중', time: (minutes: number, seconds: number): string => `${minutes}분 ${seconds}초`,
    used: (used: string, most: string): string => `${most} 중 ${used}`,
    list: '로그인된 기기', columns: ['기기', '로그인', '마지막 접속'], thisOne: '이 기기', ends: (when: string): string => `${when} 종료`,
    end: '세션 끝내기', endOthers: '다른 세션 모두 끝내기', close: '닫기', since: (at: string): string => `${at} 로그인`,
    ended: '세션을 끝냈습니다.', endedOthers: '다른 세션을 모두 끝냈습니다.',
  },
};

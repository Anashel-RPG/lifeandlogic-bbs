// follows: simple
// The words of the files in Korean: the rows of a draft, the library, the viewers.
import type { Pack } from '../types';

export const files: Pack['files'] = {
  TYPE: { png: 'PNG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', txt: 'TXT', pdf: 'PDF', zip: 'ZIP', mp3: 'MP3', wav: 'WAV', mp4: 'MP4' },
  UP: {
    attach: '파일 첨부…', photo: '사진 찍기', list: '파일', stop: '중지', remove: '빼기', view: '보기', again: '다시 고르기…',
    stopOne: (name: string): string => `“${name}” 중지`, removeOne: (name: string): string => `“${name}” 빼기`,
    viewOne: (name: string): string => `“${name}” 보기`, againOne: (name: string): string => `“${name}” 다시 고르기`,
    progress: (name: string): string => `“${name}” 올리는 중`,
    some: (sent: string, all: string): string => `${all} 중 ${sent}`,
    waits: '네트워크를 기다리는 중', retries: '다시 시도하는 중', signedOut: '로그인을 기다리는 중',
    ready: (name: string): string => `“${name}” 파일을 첨부했습니다.`, removed: (name: string): string => `“${name}” 파일을 뺐습니다.`,
    unreadPhoto: 'BBS가 카메라가 남긴 정보를 읽지 못해 사진에 찍은 장소와 시간이 남아 있을 수 있습니다. 공유하고 싶지 않으면 사진을 빼세요.',
    empty: '빈 파일입니다. 다른 파일을 고르세요.',
    lost: '파일이 온전히 도착하지 않았습니다. 이어서 올리려면 이 기기에서 다시 고르고 필요 없으면 빼세요.',
    other: '다른 파일입니다. 이름과 크기가 같은 파일을 고르세요.',
    broken: '올리는 동안 파일이 바뀌었습니다. 파일을 뺀 다음 다시 첨부하세요.',
    unread: '기기가 이 파일을 읽도록 허용하지 않았습니다. 다시 고르세요.',
    type: '이 파일은 보관할 수 없습니다. PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV, MP4를 쓰세요. 이름의 확장자도 형식과 같아야 합니다.',
  },
  LIB: {
    title: '자료실', file: '파일', by: '공유한 사람', act: '작업', files: '이 자료실의 파일', unread: '안 읽음', pending: '승인 대기 중',
    hint: '여기에서 미디어를 보거나 이 기기의 파일을 여세요.', local: '이 기기의 미디어 열기…', bottom: '미디어는 뷰어에서 열립니다. ZIP 파일은 바로 내려받습니다.',
    add: '파일 추가…', view: '보기', viewOne: (name: string): string => `“${name}” 보기`,
    download: (type: string): string => `${type} 내려받기`, downloadOne: (name: string): string => `“${name}” 내려받기`,
    more: '파일 더 보기', all: (n: string): string => `파일 ${n}개`, first: (n: string): string => `처음 파일 ${n}개`, none: '아직 파일이 없는 자료실입니다.', noLibrary: '아직 BBS에 자료실이 없습니다.',
    downloads: (n: string, one: boolean): string => (one ? '내려받기 1회' : `내려받기 ${n}회`),
    notMedia: '여기에서 열 수 없는 파일입니다. 그림, 영상, 소리 파일을 고르세요.',
    about: '설명', put: '자료실에 넣기',
    describe: '어떤 파일인지 몇 마디로 쓰세요.',
    putSoon: '파일이 온전히 도착하면 자료실에 들어갑니다.', adding: '자료실에 넣는 중…', offline: '오프라인 상태입니다. 다시 온라인이 되면 자료실에 들어갑니다.',
    slow: '차례를 기다리고 있습니다. 곧 자료실에 들어갑니다.',
    added: (name: string): string => `“${name}” 파일이 자료실에 들어갔습니다.`,
    approved: (name: string): string => `“${name}” 파일을 승인했습니다.`, sent: (name: string): string => `“${name}” 파일을 브라우저의 다운로드로 보냈습니다.`,
  },
  SEE: {
    kinds: { picture: '그림 뷰어', movie: '영상 뷰어', sound: '소리 재생기', text: '텍스트 뷰어' },
    file: '파일', download: '내려받기', close: '닫기', here: '이 기기에서만 열려 있습니다.', mail: '메시지', conference: '게시판', person: '프로필', draft: '초안',
    cannot: '이 브라우저에서 표시할 수 없는 파일입니다. 사본은 저장할 수 있습니다.', cannotHere: '이 브라우저에서 표시할 수 없는 파일입니다.',
    gone: '존재하지 않거나 열람할 수 없는 항목입니다.',
    play: '재생 버튼을 누르면 시작합니다.', part: (shown: string): string => `처음 ${shown}만 여기에 보입니다. 나머지를 읽으려면 파일을 내려받으세요.`, blank: '글자가 없는 파일입니다.',
  },
};

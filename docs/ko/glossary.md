# 용어집

> [영어 원문](../glossary.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

이 프로젝트에서 만나는 낱말을 영어 이름의 알파벳순으로 모았습니다. 셋째 열은 그 낱말이 나오는 곳입니다.

| 낱말 | 뜻 | 나오는 곳 |
|---|---|---|
| 알람 (alarm) | 서류함이 자기에게 남겨 두는 쪽지. 때가 되면 깨어나 맡은 일을 마칩니다 | [다른 객체에 맡기는 일](../architecture.md#work-for-another-object) |
| BBS | 전자 게시판 시스템(bulletin board system). 1980년대와 1990년대에 사람들이 전화를 걸어 메시지를 남기던 컴퓨터입니다 | [역사](../history.md) |
| 바인딩 (binding) | Worker 하나가 버킷이나 다른 Worker 같은 것 하나를 쓰도록 주는 허가 | `wrangler.jsonc`라는 이름의 파일들 |
| 버킷 (bucket) | Cloudflare R2에 있는 파일 보관실 | [6단계](cloudflare.md#6-보관실-만들기) |
| 캐시 (cache) | 매번 원본에 묻지 않도록 읽는 사람 가까이에 두는 사본 | [빠르게 움직이는 까닭](how-it-works.md#빠르게-움직이는-까닭) |
| 커밋 (commit) | 코드를 저장해 둔 한 시점. 고유한 번호가 붙습니다. BBS의 버전마다 커밋이 하나씩 적혀 있습니다 | [변경 배포하기](operator.md#변경-배포하기) |
| 게시판 (conference) | 토론 하나. 글과 권한 목록이 따로 있습니다 | [토론에서 맡는 역할](how-it-works.md#토론에서-맡는-역할) |
| DNS | 주소마다 어느 컴퓨터가 답하는지 알려 주는 공개 목록 | [3단계](cloudflare.md#3-도메인-마련하기) |
| 도메인 (domain) | `example.com`처럼 사람들이 입력하는 주소 | [3단계](cloudflare.md#3-도메인-마련하기) |
| 입구 (door) | “이 초안 보내기”처럼 BBS로 들어오는 길 하나. 개발자는 route나 endpoint라고 부릅니다 | [doors.txt](../../workers/bbs/doors.txt), [텔레메트리](telemetry.md#요청-탭) |
| 시험 실행 (dry run) | 아무것도 보내지 않고 명령을 미리 돌려 보는 것 | [8단계](cloudflare.md#8-온라인에서-연습하기) |
| Durable Object | 담당 직원이 한 명 있는 작은 보관함. 회원, 게시판, 채팅방마다 하나씩 있습니다 | [데이터가 있는 곳](how-it-works.md#데이터가-있는-곳) |
| 에지 (edge) | 방문자와 가장 가까이 있는 Cloudflare의 컴퓨터 | [아키텍처](../architecture.md#request-path) |
| ETag | 페이지가 바뀌면 함께 바뀌는 표시. 브라우저는 이 표시를 보고 이미 받은 사본을 계속 씁니다 | [읽는 사람끼리 일을 나누기](../architecture.md#sharing-work-among-readers) |
| 로비 (lobby) | 열려 있는 바탕 화면에 새 소식을 알리려고 그 연결을 맡아 두는 서류함 | [Board 안내](../areas/board.md) |
| 중앙값 (median) | 한가운데 값. 절반은 이보다 작고 절반은 이보다 큽니다. 텔레메트리에서는 “보통 걸리는 시간”이라고 합니다 | [텔레메트리](telemetry.md#요청-탭) |
| 마이그레이션 (migration) | 보관함의 구조를 바꾸는 번호 붙은 작업. 차례대로 한 번씩만 합니다 | [아키텍처](../architecture.md#releases) |
| 네임서버 (nameserver) | 도메인에 관한 질문에 답하는 컴퓨터 | [3단계](cloudflare.md#3-도메인-마련하기) |
| 운영자 (operator) | BBS를 운영하는 사람. 옛 BBS에서는 시솝(sysop)이라고 불렀습니다 | [운영자 안내서](operator.md) |
| 실행 장소 (place) | 버전이 움직이는 곳. 내 컴퓨터, 연습, 운영의 세 곳이 있습니다 | [실행 장소 고르기](operator.md#실행-장소-고르기) |
| 연습용 BBS (practice place) | 예행연습을 하려고 온라인에 따로 두는 온전한 두 번째 BBS. 짧은 이름은 `next`입니다 | [8단계](cloudflare.md#8-온라인에서-연습하기) |
| R2 | Cloudflare의 파일 저장소 | [6단계](cloudflare.md#6-보관실-만들기) |
| 배포 (release) | 버전 하나를 온라인에 올리는 일 | [변경 배포하기](operator.md#변경-배포하기) |
| 요청 (request) | 브라우저가 BBS에 보내는 질문 하나 | [텔레메트리](telemetry.md#요청-탭) |
| Resend | 로그인 메일을 배달하는 회사 | [2단계](cloudflare.md#2-계정-두-개-만들기) |
| 행 (row) | 보관함에 들어 있는 한 줄. 메시지 하나나 설정 하나가 한 행입니다 | [텔레메트리](telemetry.md#객체-탭) |
| 봉인 프로그램 (seal) | 이메일 주소를 봉인하고 열며 메일을 보내는 Worker | [데이터](../data.md#email-addresses) |
| 비밀 값 (secret) | Worker 하나만 읽을 수 있는 설정 | [7단계](cloudflare.md#7-비밀-값-넣기) |
| Secrets Store | Cloudflare 계정의 금고. 한번 넣은 키는 다시 읽을 수 없습니다 | [5단계](cloudflare.md#5-금고에-메일-키-넣기) |
| 대역 프로그램 (stand-in) | 연습하는 동안 메일 서비스 역할을 맡는 Worker | [실행 장소 고르기](operator.md#실행-장소-고르기) |
| 정적 파일 (static asset) | 그림처럼 미리 만들어 둔 파일. BBS에 묻지 않고 바로 나누어 줍니다 | [아키텍처](../architecture.md#request-path) |
| Tail Worker | 방문이 끝난 뒤에 그 방문을 전해 듣는 Worker | [텔레메트리](telemetry.md#방문이-숫자가-되기까지) |
| 터미널 (terminal) | 명령을 입력하는 창 | [1단계](cloudflare.md#1-내-컴퓨터에서-해-보기) |
| Worker | Cloudflare의 컴퓨터에서 움직이는 프로그램 | [낱말 여덟 개](cloudflare.md#시작하기-전에-알아-둘-낱말-여덟-개) |
| Wrangler | 터미널에서 쓰는 Cloudflare의 도구 | [5단계](cloudflare.md#5-금고에-메일-키-넣기) |

[문서 목차](contents.md)

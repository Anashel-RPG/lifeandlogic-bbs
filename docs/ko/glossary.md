# 용어집

> [영어 원문](../glossary.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

이 프로젝트에 나오는 낱말을 모았습니다. 영어로 쓰는 이름이 먼저 알파벳순으로 나오고 그다음 한국어 낱말이 가나다순으로 나옵니다. 괄호 안의 영어는 코드나 Cloudflare 화면에서 보게 되는 이름입니다. *door*나 *print*처럼 이 프로젝트의 코드에서만 쓰는 이름도 있습니다. 마지막 열은 그 낱말이 나오는 곳입니다.

| 낱말 | 뜻 | 나오는 곳 |
|---|---|---|
| BBS | 전자 게시판 시스템(bulletin board system). 1980년대와 1990년대에 사람들이 전화로 접속해 메시지를 읽고 남기던 컴퓨터 | [역사](../history.md) |
| DNS | 웹 주소마다 어느 컴퓨터가 답하는지 알려 주는 공개 시스템 | [설치 3단계](cloudflare.md#3-도메인-연결하기) |
| Durable Object | 변경을 한 번에 하나씩 처리하는 Cloudflare의 작은 데이터베이스. 회원, 게시판, 채팅방마다 하나씩 있습니다 | [데이터가 저장되는 곳](how-it-works.md#데이터가-저장되는-곳) |
| ETag | 페이지가 바뀌면 함께 바뀌는 태그. 브라우저는 이 태그를 보고 이미 받은 사본을 계속 써도 되는지 압니다 | [읽는 사람끼리 일을 나누기](../architecture.md#sharing-work-among-readers) |
| live | 회원들이 실제로 쓰는 운영 중인 BBS. 다른 하나는 연습용 BBS입니다 | [BBS 고르기](operator.md#bbs-고르기) |
| next | 명령과 Cloudflare에서 쓰는 연습용 BBS의 짧은 이름 | [요약표](cheat-sheet.md) |
| R2 | Cloudflare의 파일 저장소 | [설치 6단계](cloudflare.md#6-저장소-만들기) |
| Resend | BBS의 메일을 배달하는 회사 | [설치 2단계](cloudflare.md#2-계정-두-개-만들기) |
| seal | 이메일 주소를 암호화하고 복호화하며 메일을 보내는 Worker. 코드에서 sealed라고 쓴 주소는 암호화된 주소입니다 | [데이터 안내](../data.md#email-addresses) |
| Secrets Store | Cloudflare 계정에서 키를 보관하는 곳. 저장한 키는 다시 표시되지 않습니다 | [설치 5단계](cloudflare.md#5-메일-키-저장하기) |
| Tail Worker | 답이 나간 뒤에 요청의 기록을 받는 Worker | [텔레메트리](telemetry.md#요청을-세는-방법) |
| Worker | Cloudflare의 컴퓨터에서 실행되는 프로그램 | [Cloudflare 용어 여덟 개](cloudflare.md#cloudflare-용어-여덟-개) |
| Wrangler | 터미널에서 명령으로 쓰는 Cloudflare의 도구 | [설치 5단계](cloudflare.md#5-메일-키-저장하기) |
| 게시판 (conference) | 토론 하나. 글과 역할 목록이 따로 있습니다 | [게시판의 역할](how-it-works.md#게시판의-역할) |
| 경로 (door) | “이 초안 보내기”처럼 BBS가 받는 요청의 한 종류. 코드에서는 door라고 부릅니다 | [doors.txt](../../workers/bbs/doors.txt), [텔레메트리](telemetry.md#요청-탭) |
| 네임서버 (nameserver) | 도메인의 DNS 레코드를 가지고 답하는 컴퓨터 | [설치 3단계](cloudflare.md#3-도메인-연결하기) |
| 도메인 (domain) | `example.com`처럼 사람들이 입력하는 주소 | [설치 3단계](cloudflare.md#3-도메인-연결하기) |
| 로비 (lobby) | 열려 있는 바탕 화면과 연결을 유지하며 새 소식이 생기면 알려 주는 Durable Object | [게시판 목록](../areas/board.md) |
| 마이그레이션 (migration) | 데이터베이스의 구조를 바꾸는 작업. 번호가 붙어 있고 차례대로 한 번씩만 적용합니다 | [아키텍처](../architecture.md#releases) |
| 모의 서비스 (stand-in) | 연습용 BBS에서 메일 서비스를 대신하는 Worker | [BBS 고르기](operator.md#bbs-고르기) |
| 바인딩 (binding) | Worker 하나가 버킷이나 다른 Worker를 쓰도록 허락하는 설정 | `wrangler.jsonc`라는 이름의 파일들 |
| 배포 (release) | 온라인에 올린 버전 또는 버전을 올리는 일 | [새 버전 배포하기](operator.md#새-버전-배포하기) |
| 버킷 (bucket) | Cloudflare의 파일 저장소 R2에 있는 폴더 | [설치 6단계](cloudflare.md#6-저장소-만들기) |
| 비밀 값 (secret) | 암호화 키처럼 코드에 적지 않는 비공개 설정 | [설치 7단계](cloudflare.md#7-비밀-값-설정하기) |
| 시험 실행 (dry run) | 아무것도 보내지 않고 명령을 시험해 보는 일 | [설치 8단계](cloudflare.md#8-연습용-bbs-올리기) |
| 실행 장소 (place) | 버전이 실행되는 곳을 가리키는 코드의 이름. 내 컴퓨터, 연습용 BBS, 운영 중인 BBS가 있습니다. 설정은 `place.json` 파일에 들어 있습니다 | [BBS 고르기](operator.md#bbs-고르기) |
| 알람 (alarm) | Durable Object가 나중에 일을 마치려고 스스로 맞춰 두는 알림 | [다른 객체에 맡기는 일](../architecture.md#work-for-another-object) |
| 에지 (edge) | 방문자와 가장 가까운 Cloudflare의 컴퓨터 | [아키텍처](../architecture.md#request-path) |
| 연습용 BBS (practice board) | 회원에게 보내기 전에 새 버전을 시험하는 온전한 두 번째 BBS | [설치 8단계](cloudflare.md#8-연습용-bbs-올리기) |
| 요청 (request) | 브라우저가 BBS에 보내는 질문 하나 | [텔레메트리](telemetry.md#요청-탭) |
| 운영자 (operator) | BBS를 운영하는 사람. 예전에는 시솝(sysop)이라고 불렀습니다 | [운영자 안내서](operator.md) |
| 정적 파일 (static asset) | 이미지처럼 누구에게나 똑같은 파일. Cloudflare가 BBS에 묻지 않고 바로 보냅니다 | [아키텍처](../architecture.md#request-path) |
| 중앙값 (median) | 한가운데 값. 절반은 이보다 작고 절반은 이보다 큽니다. 텔레메트리에는 “보통 걸리는 시간”으로 나옵니다 | [텔레메트리](telemetry.md#요청-탭) |
| 캐시 (cache) | 매번 원본을 요청하지 않도록 읽는 사람 가까이에 두는 사본 | [BBS가 빠른 까닭](how-it-works.md#빠른-까닭) |
| 커밋 (commit) | 번호를 붙여 저장한 코드의 한 버전. BBS의 버전마다 어느 커밋으로 만들었는지 나옵니다 | [새 버전 배포하기](operator.md#새-버전-배포하기) |
| 터미널 (terminal) | 명령을 입력하는 창 | [설치 1단계](cloudflare.md#1-내-컴퓨터에서-먼저-써-보기) |
| 해시값 (print) | 이메일 주소나 비밀 값으로 계산한 코드. BBS는 해시값 두 개를 비교할 뿐 원래 값으로 되돌리지는 못합니다 | [데이터 안내](../data.md#email-addresses) |
| 행 (row) | 데이터베이스의 한 줄. 메시지 하나나 설정 하나가 한 행입니다 | [텔레메트리](telemetry.md#객체-탭) |

[문서 목차](contents.md)

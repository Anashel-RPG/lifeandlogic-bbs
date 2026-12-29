# 문서 목차

> [영어 원문](../README.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

![BBS 운영 안내서의 표지. 1990년대 컴퓨터 화면에 Life and Logic BBS의 바탕 화면이 보입니다](pictures/cover.png)

한국어로 옮긴 문서는 여덟 개입니다. 프로젝트 소개, 단계별 안내, 작동 방식, 운영자 안내서, 텔레메트리, 요약표, 용어집과 이 목차입니다. 다른 문서는 영어로 되어 있습니다.

## 어디서 시작할까요

| 하려는 일 | 읽을 곳 |
|---|---|
| BBS를 처음으로 써 보기 | [내 컴퓨터에서 실행하기](README.md#내-컴퓨터에서-실행하기) |
| Cloudflare가 처음이어도 BBS 운영하기 | [내 BBS 열기, 단계별 안내](cloudflare.md) |
| “보내기”를 누르면 일어나는 일 이해하기 | [BBS의 작동 방식](how-it-works.md) |
| 그래프를 읽고 어떻게 할지 정하기 | [텔레메트리](telemetry.md) |
| 날마다 BBS 돌보기 | [운영자 안내서](operator.md) |
| 명령 찾기 | [요약표](cheat-sheet.md) |
| 낱말 찾기 | [용어집](glossary.md) |
| 안내서 번역하기 | [번역 안내서](../translating.md) |
| 코드 고치기 | [아키텍처](../architecture.md)를 읽은 다음 [영역 안내서](../areas/README.md) |

아래에는 모든 문서의 목록이 있습니다.

## BBS 이용과 운영

| 문서 | 다루는 내용 |
|---|---|
| [프로젝트 소개](README.md) | BBS가 무엇인지, 예시 회원으로 어떻게 써 보는지 |
| [내 BBS 열기, 단계별 안내](cloudflare.md) | 비용, 그리고 비어 있는 Cloudflare 계정에서 회원에게 연 BBS까지 열 단계 |
| [BBS의 작동 방식](how-it-works.md) | 그림으로 보는 사람들, 역할, 저장되는 곳, 메시지 하나의 여정 |
| [운영자 안내서](operator.md) | 설정, 날마다 하는 일, 신고, 업데이트, 백업, 고장 |
| [텔레메트리](telemetry.md) | “요청”, “객체”, “파일” 탭을 읽는 법 |
| [요약표](cheat-sheet.md) | 모든 명령과 주소와 Cloudflare 이름을 모은 한 페이지 |
| [용어집](glossary.md) | 프로젝트에서 쓰는 낱말과 그 뜻 |
| [버전 1의 기능](../features.md) | 기능 130개, 기능마다 쓰는 창과 테스트 |
| [로드맵](../../ROADMAP.md) | 아직 아무도 만들지 않은 아이디어. 영역과 번호로 정리했습니다 |
| [데이터 안내](../data.md) | BBS가 무엇을 얼마 동안 저장하는지, 계정을 삭제한 뒤에 무엇이 남는지 |
| [보안](../../SECURITY.md) | 취약점을 비공개로 신고하는 방법과 회원을 보호하는 방법 |
| [용량 안내](../capacity.md) | 회원이 100,000명인 BBS의 예상 사용량과 비용 |
| [번역 안내서](../translating.md) | OpenAI 모델로 이 안내서들을 번역하고 결과를 검토받는 방법 |
| [역사](../history.md) | 전화선에서 창이 있는 바탕 화면까지 BBS가 걸어온 길 |

## BBS 고치기

| 문서 | 다루는 내용 |
|---|---|
| [기여 안내서](../../CONTRIBUTING.md) | 코드가 어떻게 짜여 있는지, 변경을 보내기 전에 무엇을 실행하는지 |
| [아키텍처](../architecture.md) | 요청을 처리하는 방법, 기록마다 코드의 어느 부분이 쓰는지 |
| [영역 안내서](../areas/README.md) | BBS의 부분마다 쓰이는 파일과 데이터와 테스트 |
| [화면 부품](../../workers/bbs/app/kit/README.md) | 화면을 만들 때 쓰는 창, 버튼, 목록 |
| [테마](../../workers/bbs/app/looks/README.md) | 세 가지 테마의 스타일 시트. 코드에서는 테마를 look이라고 부릅니다 |
| [그림 출처](../../ART.md) | 그림과 글꼴을 누가 또는 무엇으로 만들었는지, 어떤 라이선스가 적용되는지 |
| [그림 다시 만들기](../../tools/art/README.md) | 명령과 여기에 필요한 원본 파일 |
| [그림이 만들어진 과정](../../tools/art/PROVENANCE.md) | 첫 스케치부터 수정까지 아이콘 묶음마다의 이력 |
| [버그 신고 양식](../../.github/ISSUE_TEMPLATE/fault.md) | 무언가 작동하지 않을 때 적어야 하는 것 |
| [기능 요청 양식](../../.github/ISSUE_TEMPLATE/feature.md) | BBS에 바라는 기능을 설명하는 방법 |
| [풀 리퀘스트 양식](../../.github/pull_request_template.md) | 변경을 보낼 때 쓰는 내용 |

## 영역 안내서

안내서마다 동작 하나가 코드에서 어떻게 처리되는지 따라갑니다. 고치려는 부분을 고르세요.

| BBS의 부분 | 안내서 |
|---|---|
| 계정 | [로그인](../areas/sign.md), [계정 사본 받기와 계정 삭제](../areas/leave.md) |
| 페이지와 바탕 화면 | [공개 주소](../areas/public.md), [바탕 화면](../areas/desk.md), [화면에 나오는 글](../areas/words.md) |
| 함께 쓰는 데이터 | [요청 형식](../areas/shapes.md), [게시판 목록](../areas/board.md) |
| 토론 | [게시판](../areas/conf.md), [메일](../areas/mail.md), [채팅](../areas/chat.md) |
| 회원 도구 | [프로필](../areas/people.md), [일정](../areas/dates.md), [찾기](../areas/search.md) |
| 파일과 연결 | [파일](../areas/files.md), [연결된 에이전트](../areas/agent.md) |
| 운영자 콘솔 | [신고, 회원, 텔레메트리](../areas/ops.md) |

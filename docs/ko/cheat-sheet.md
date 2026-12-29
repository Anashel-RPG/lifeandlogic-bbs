# 요약표

> [영어 원문](../cheat-sheet.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

BBS의 명령, 주소, 이름을 한 페이지에 모았습니다. 명령은 `board` 폴더에서 입력하세요. 배포하는 명령을 쓰려면 같은 터미널에 [장소 파일](cloudflare.md#4-장소-파일-채우기)이 지정되어 있어야 합니다.

## 내 컴퓨터에서

| 하려는 일 | 입력할 명령 |
|---|---|
| 예시 회원이 있는 연습용 BBS 열기 | `node tools/practice.mjs` |
| 비어 있는 BBS 열기 | `node tools/practice.mjs --empty` |
| 포트 고르기 | `node tools/practice.mjs --port 8443` |
| 멈추기 | Ctrl+C |
| 테스트 돌리기 | `npm test` |
| 배포할 때 확인하는 것을 모두 돌리기 | `npm run check` |
| 코드를 나누기 전에 키와 개인 경로가 있는지 찾기 | `npm run scan` |

## 온라인에 있는 내 BBS

| 하려는 일 | 입력할 명령 |
|---|---|
| 장소 파일의 위치 알려 주기, Mac이나 Linux | `export BBS_PLACE="<your folder>/place.json"` |
| 같은 일, PowerShell | `$env:BBS_PLACE = "<your folder>\place.json"` |
| 지금 쓰는 Cloudflare 계정 보기 | `npx wrangler whoami` |
| 아무것도 보내지 않고 예행연습하기 | `node publish.mjs next --dry-run` |
| 연습용 BBS에 배포하기 | `node publish.mjs next --go` |
| 운영 중인 BBS에 배포하기 | `node publish.mjs live --go` |
| 배포 목록 읽기 | `node publish.mjs live --log` |
| 되돌리면 어느 버전이 되는지 보기 | `node publish.mjs live --back` |
| 이전 버전으로 되돌리기 | `node publish.mjs live --back --go --why "<the reason>"` |
| 비밀 값의 이름 목록 보기 | `npx wrangler secret list --name ll-bbs` |

실행 장소마다 첫 배포에는 `--first "a new board"`도 붙여야 합니다. 명령 하나하나는 [내 BBS 열기](cloudflare.md)에서 설명하며 `node publish.mjs`만 입력하면 모든 명령이 나옵니다.

## BBS의 주소

| 주소 | 나오는 것 |
|---|---|
| `/` | 바탕 화면 |
| `/board`, `/news`, `/community`, `/user-guide` | 그 이름의 창. 나머지는 [링크 나누기](operator.md#링크-나누기)에 있습니다 |
| `/help`, `/history`, `/terms`, `/privacy` | 글로 된 페이지 |
| `/health` | 지금 움직이는 버전 |

## Cloudflare 계정에 있는 이름

| 이름 | 정체 | 연습용 이름 |
|---|---|---|
| `ll-bbs` | BBS | `ll-bbs-next` |
| `ll-bbs-seal` | 우편실 | `ll-bbs-seal-next` |
| `ll-bbs-telemetry` | 집계 담당 | `ll-bbs-telemetry-next` |
| 없음 | 메일 서비스의 대역 프로그램 | `ll-bbs-stand-in-next` |
| `ll-bbs-files` | 회원의 파일 | `ll-bbs-files-next` |
| `ll-bbs-copies` | 야간 사본 | `ll-bbs-copies-next` |

[문서 목차](contents.md)

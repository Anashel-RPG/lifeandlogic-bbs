# 요약표

> [영어 원문](../cheat-sheet.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

자주 쓰는 명령과 주소와 Cloudflare 이름을 한 페이지에 모았습니다. 명령은 `board` 폴더 안에서 입력하세요. 버전을 온라인에 올리는 명령을 쓰려면 같은 터미널에 [설정 파일](cloudflare.md#4-설정-파일-채우기)의 위치도 알려 주어야 합니다.

## 내 컴퓨터에서

| 하려는 일 | 입력할 명령 |
|---|---|
| 예시 회원이 있는 연습용 BBS 시작하기 | `node tools/practice.mjs` |
| 비어 있는 연습용 BBS 시작하기 | `node tools/practice.mjs --empty` |
| 연습용 BBS의 포트 정하기 | `node tools/practice.mjs --port 8443` |
| 연습용 BBS 멈추기 | Ctrl+C |
| 테스트 실행하기 | `npm test` |
| 배포할 때 하는 검사를 모두 실행하기 | `npm run check` |
| 코드를 공유하기 전에 키와 개인 경로가 남아 있는지 찾기 | `npm run scan` |

## 온라인에 있는 내 BBS

| 하려는 일 | 입력할 명령 |
|---|---|
| Mac이나 Linux에서 터미널에 설정 파일의 위치 알려 주기 | `export BBS_PLACE="<your folder>/place.json"` |
| PowerShell에서 터미널에 설정 파일의 위치 알려 주기 | `$env:BBS_PLACE = "<your folder>\place.json"` |
| 어느 Cloudflare 계정으로 로그인했는지 보기 | `npx wrangler whoami` |
| 아무것도 보내지 않고 배포를 시험하기 | `node publish.mjs next --dry-run` |
| 연습용 BBS 업데이트하기 | `node publish.mjs next --go` |
| 운영 중인 BBS 업데이트하기 | `node publish.mjs live --go` |
| 지난 배포 목록 보기 | `node publish.mjs live --log` |
| 되돌리면 어느 버전이 되는지 보기 | `node publish.mjs live --back` |
| 이전 버전으로 되돌리기 | `node publish.mjs live --back --go --why "<the reason>"` |
| 비밀 값의 이름 목록 보기 | `npx wrangler secret list --name ll-bbs` |

연습용 BBS와 운영 중인 BBS 모두 맨 처음 배포할 때는 `--first "a new board"`를 덧붙입니다. 명령마다 자세한 설명은 [단계별 안내](cloudflare.md)에 있습니다. `node publish.mjs`만 입력하면 배포 명령이 모두 나옵니다.

## BBS의 주소

| 주소 | 열리는 것 |
|---|---|
| `/` | 바탕 화면 |
| `/board`, `/news`, `/community`, `/user-guide` | 그 이름의 창. 나머지는 [링크 공유하기](operator.md#링크-공유하기)에 있습니다 |
| `/help`, `/history`, `/terms`, `/privacy` | 글로 된 페이지 |
| `/health` | 지금 운영 중인 BBS의 버전 |

## Cloudflare 계정에 있는 이름

| 운영 중인 BBS | 연습용 BBS | 무엇인지 |
|---|---|---|
| `ll-bbs` | `ll-bbs-next` | BBS |
| `ll-bbs-seal` | `ll-bbs-seal-next` | 이메일 주소를 암호화하고 메일을 보내는 프로그램 |
| `ll-bbs-telemetry` | `ll-bbs-telemetry-next` | 요청을 세는 프로그램 |
| 없음 | `ll-bbs-stand-in-next` | 메일 서비스를 대신하는 모의 서비스 |
| `ll-bbs-files` | `ll-bbs-files-next` | 회원의 파일 |
| `ll-bbs-copies` | `ll-bbs-copies-next` | 야간 백업 |

[문서 목차](contents.md)

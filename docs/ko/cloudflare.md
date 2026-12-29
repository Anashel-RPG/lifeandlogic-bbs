# 내 BBS 열기, 단계별 안내

> [영어 원문](../cloudflare.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

비어 있는 Cloudflare 계정에서 시작해 내 이름을 건 BBS를 여는 데까지 함께 갑니다. Cloudflare를 몰라도, 터미널을 써 본 적이 거의 없어도 괜찮습니다. 단계마다 무엇을 위한 일인지, 무엇을 입력하는지, 무엇이 보여야 하는지 알려 드립니다. 어느 단계에서든 멈추었다가 다른 날 이어서 해도 됩니다.

![세 묶음으로 나눈 열 단계. 준비하고 Cloudflare를 설정하고 BBS를 엽니다](pictures/set-up.png)

**이 페이지의 내용:** [비용](#비용) · [준비할 것](#준비할-것) · [Cloudflare 용어 여덟 개](#cloudflare-용어-여덟-개) · [1. 내 컴퓨터에서 먼저 써 보기](#1-내-컴퓨터에서-먼저-써-보기) · [2. 계정 두 개 만들기](#2-계정-두-개-만들기) · [3. 도메인 연결하기](#3-도메인-연결하기) · [4. 설정 파일 채우기](#4-설정-파일-채우기) · [5. 메일 키 저장하기](#5-메일-키-저장하기) · [6. 저장소 만들기](#6-저장소-만들기) · [7. 비밀 값 설정하기](#7-비밀-값-설정하기) · [8. 연습용 BBS 올리기](#8-연습용-bbs-올리기) · [9. 운영 시작하기](#9-운영-시작하기) · [10. BBS 열기](#10-bbs-열기) · [문제가 생겼을 때](#문제가-생겼을-때) · [지출 확인하기](#지출-확인하기)

## 비용

친구들끼리 쓰는 BBS라면 한 달에 5달러쯤에 도메인 값을 더해 예상하면 됩니다. 가격은 미국 달러이며 2026년 12월 28일에 확인했습니다.

| 서비스 | 가격 | 작은 BBS가 쓰는 양 |
|---|---|---|
| Workers Paid 요금제 | 계정 전체에 한 달 5달러 | 한 달 요청 1,000만 건이 요금제에 들어 있습니다 |
| BBS의 메시지와 회원을 저장하는 Durable Objects | 한 달에 요청 100만 건, 읽은 행 250억 개, 쓴 행 5,000만 개, 5 GB까지 요금제에 포함(행은 데이터베이스의 한 줄) | 대개 포함된 양보다 적습니다 |
| BBS의 파일을 저장하는 R2 | 처음 10 GB는 무료. 그다음부터 1 GB에 한 달 0.015달러이고 2027년에 시작하는 구독은 0.0185달러 | 회원들이 파일을 많이 보내기 전까지는 없습니다 |
| 도메인 | 이름에 따라 다르며 1년 단위로 냅니다 | 도메인 한 개 |
| 메일을 배달하는 Resend | [Resend의 가격 페이지](https://resend.com/pricing) 참고 | 로그인할 때마다 메일 한 통 |

Workers 무료 요금제로는 부족합니다. BBS의 활동 그래프인 텔레메트리가 유료 요금제에만 있는 기능을 쓰기 때문입니다. 모든 종류의 BBS를 재 본 것은 아니니 첫 달에는 청구서를 직접 확인하세요. 규모가 아주 큰 쪽으로는 회원 100,000명일 때 한 달에 487달러쯤 든다고 [용량 안내](../capacity.md)에서 추정합니다.

지금 가격은 Cloudflare의 [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/) 페이지에서 확인하세요.

## 준비할 것

2단계를 시작하기 전에 모아 두면 도중에 멈추지 않아도 됩니다.

- [ ] 프로그램을 설치해도 되는 컴퓨터. Node.js 24와 Git을 설치해 둡니다
- [ ] 자주 확인하는 이메일 주소. BBS를 운영하는 사람, 곧 운영자로 로그인할 때 씁니다
- [ ] Workers 요금제와 R2에 쓸 결제 카드
- [ ] BBS의 이름과 BBS가 쓸 도메인
- [ ] 도메인이 이미 있다면 도메인을 산 사이트의 내 비밀번호
- [ ] 7단계의 비밀 값을 저장할 비밀번호 관리 프로그램

다음에 명령이 다시 필요할 때는 모든 명령을 한 페이지에 모은 [요약표](cheat-sheet.md)를 보세요.

## Cloudflare 용어 여덟 개

아래 단계와 Cloudflare 대시보드에 이 여덟 가지 이름이 나옵니다. 그림에서 하나씩 설명합니다.

![Cloudflare 용어 여덟 개와 짧은 설명](pictures/cloudflare-words.png)

다른 낱말은 [용어집](glossary.md)에 있습니다.

## 1. 내 컴퓨터에서 먼저 써 보기

*무료이고 계정도 필요 없습니다.*

[내 컴퓨터에서 실행하기](README.md#내-컴퓨터에서-실행하기)를 따라 하세요. Node.js와 Git을 설치하고 프로젝트를 복사한 다음 예시 회원으로 로그인하게 됩니다. 앞으로 온라인에 올릴 것이 무엇인지 미리 볼 수 있고 컴퓨터가 준비되었는지도 확인됩니다.

**잘 되었다면** Alex Grant의 바탕 화면이 보입니다. 다 둘러보았으면 터미널에서 Ctrl+C를 눌러 BBS를 멈추세요.

**터미널이 처음이라면** 한 줄을 입력하고 Enter 키를 누른 다음 프롬프트가 다시 나올 때까지 기다리세요. 프롬프트는 터미널이 준비되었을 때 나오는 짧은 글자입니다. 그다음에 다음 줄을 입력합니다. 아래 명령은 모두 방금 프로젝트를 복사한 `board` 폴더 안에서 입력합니다. 터미널을 닫았다면 다시 열고 `cd`와 빈칸을 입력한 뒤 그 폴더의 경로를 붙이고 Enter 키를 누르세요. Mac에서는 Finder의 폴더를 터미널 창으로 끌어다 놓으면 경로가 입력됩니다. Windows에서는 폴더를 마우스 오른쪽 버튼으로 누르고 **경로로 복사**를 고른 다음 붙여 넣으세요.

## 2. 계정 두 개 만들기

**Cloudflare**는 BBS가 실행되는 곳입니다. [dash.cloudflare.com](https://dash.cloudflare.com)에서 계정을 만든 다음 대시보드에서 두 가지를 하세요.

1. **Workers & Pages**를 열고 요금제 링크를 찾아 **Workers Paid**를 고르세요.
2. **R2 Object Storage**를 열고 켜세요. 처음 10 GB는 무료지만 Cloudflare는 결제 카드를 요구합니다.

**Resend**는 로그인 메일을 배달합니다. [resend.com](https://resend.com)에서 계정을 만드세요. 두 번 더 돌아오게 되니 페이지를 열어 두세요.

두 계정 모두 2단계 로그인을 켜세요. Cloudflare 계정에 들어온 사람은 BBS를 마음대로 다루고 Resend 계정에 들어온 사람은 BBS의 이름으로 메일을 보낼 수 있습니다.

## 3. 도메인 연결하기

도메인은 `example.com`처럼 사람들이 입력하는 주소입니다. BBS는 그 앞에 이름을 붙인 `bbs.example.com` 같은 주소를 씁니다.

**도메인이 없다면** Cloudflare 대시보드의 도메인 등록 메뉴에서 사세요. 처음부터 연결되어 있으니 Resend 부분으로 넘어가면 됩니다.

**다른 곳에서 산 도메인이 있다면** Cloudflare에 연결하세요.

1. 대시보드에서 **Onboard a domain**을 고르고 `www` 없이 도메인을 입력하세요.
2. **Free** 요금제를 고르세요. BBS에는 이것으로 충분합니다. 2단계의 Workers 요금제와는 다른 것입니다.
3. Cloudflare가 찾은 DNS 레코드가 나옵니다. 웹사이트와 이메일이 어디에 있는지 알려 주는 줄입니다. 이 도메인을 이미 쓰고 있다면 지금 회사에 있는 레코드와 비교해 빠진 것을 더하세요. 다음 단계가 끝나면 Cloudflare의 목록만 쓰입니다. 빠진 줄이 있으면 웹사이트나 이메일이 멈출 수 있으니 꼼꼼히 확인하세요.
4. Cloudflare가 `ada.ns.cloudflare.com`처럼 생긴 네임서버(*nameserver*) 두 개를 알려 줍니다. 도메인을 산 회사의 사이트로 가세요. DNSSEC이라는 설정이 켜져 있으면 끄세요. 그다음 네임서버를 Cloudflare의 두 개로 바꾸세요.
5. 도메인에 **Active**가 나올 때까지 기다리세요. 대개 몇 분이면 되고 길면 하루가 걸립니다.

**그다음 Resend에 도메인을 등록하세요.** Resend에서 **Domains**를 열고 도메인을 추가하세요. Resend가 쓰는 DNS 레코드 몇 개를 Cloudflare에 넣어야 합니다. 도메인의 주인임을 증명하고 메일이 받은편지함에 잘 도착하게 해 주는 레코드입니다. **Sign in to Cloudflare**를 고르면 Resend가 대신 넣어 줍니다. 직접 넣고 싶다면 [Resend의 Cloudflare 안내서](https://resend.com/docs/guides/dns/cloudflare)에서 칸마다 무엇을 쓰는지 보세요.

**잘 되었다면** Cloudflare에는 “Active”가, Resend에는 “Verified”가 나옵니다. 둘 다 나올 때까지 기다리세요. Resend는 확인하지 않은 도메인에서는 메일을 보내지 않습니다.

## 4. 설정 파일 채우기

BBS는 자기 주소와 이름, 그리고 어느 계정에서 실행되는지 알아야 합니다. 이 내용을 모두 `place.json`이라는 파일 하나에 씁니다. 파일은 내 컴퓨터의 `board` 폴더 바깥에 둡니다. 그래서 BBS를 업데이트해도 파일은 바뀌지 않습니다.

1. `board` 옆에 폴더를 하나 만드세요. 예를 들면 `my-board`입니다.
2. 프로젝트에 들어 있는 `tools/release/place.example.json` 파일을 그 폴더에 복사하고 이름을 `place.json`으로 바꾸세요.
3. 일반 텍스트 편집기로 파일을 열고 아래 줄을 고치세요. Windows에서는 메모장이면 됩니다. Mac의 TextEdit은 곧은 따옴표를 둥근 따옴표로 바꾸기도 하니 Visual Studio Code 같은 무료 코드 편집기를 쓰세요.

| 줄 | 쓸 내용 |
|---|---|
| `account` | Cloudflare 계정의 ID. 대시보드에서 Ctrl+K(Mac에서는 Cmd+K)를 누르고 **Copy account ID**를 찾으세요 |
| `host` | BBS의 주소. 예: `bbs.example.com` |
| `practice` | 연습용 BBS의 주소. 예: `bbs-next.example.com`. `host`와 달라야 합니다 |
| `mail` | 메일을 보내는 이름과 주소. 예: `My Board <bbs@example.com>`. Resend가 확인한 도메인을 쓰세요 |
| `vars` | 글 세 개를 바꿉니다. `BOARD`는 BBS의 이름이고 `RUN_BY`는 운영하는 사람이나 단체입니다. `CONTACT`는 사람들이 연락할 때 쓰는 웹페이지의 주소입니다. 내 웹사이트의 연락 페이지면 되고 웹사이트가 없다면 온라인 설문 양식도 괜찮습니다. `OPENING`은 `closed`로 두세요. 지금은 내가 고른 사람만 가입하게 됩니다 |
| `portal` | 쉼표까지 포함해 줄 전체를 지우고 그 자리에 `"telemetry": { "live": true },`를 쓰세요. 운영 중인 BBS에서 활동 그래프를 볼 수 있게 됩니다. portal 줄은 [내 웹사이트를 BBS에 연결](operator.md#포털-줄)하는 사람에게만 필요합니다 |
| `vault` | 지금은 그대로 두세요. 5단계에서 채웁니다 |

`portal`을 뺀 나머지 줄에서는 따옴표 사이의 글만 바꾸고 쉼표와 괄호는 그대로 두세요. 이 파일에 키나 비밀번호를 쓰는 일은 절대 없습니다.

이제 파일이 어디에 있는지 터미널에 알려 주세요. 폴더 이름을 다르게 지었다면 `my-board`를 그 이름으로 바꾸세요.

Mac이나 Linux에서:

```sh
export BBS_PLACE="../my-board/place.json"
```

Windows의 PowerShell에서:

```powershell
$env:BBS_PLACE = "..\my-board\place.json"
```

확인하려면 Mac이나 Linux에서는 `cat "$BBS_PLACE"`, PowerShell에서는 `cat $env:BBS_PLACE`를 입력하세요. **잘 되었다면** 설정 파일의 내용이 나옵니다.

터미널을 닫으면 `BBS_PLACE` 줄은 잊힙니다. 돌아올 때마다 다시 입력하세요.

## 5. 메일 키 저장하기

BBS가 Resend로 메일을 보내려면 API 키가 필요합니다. API 키는 프로그램끼리 이야기할 때 쓰는 긴 비밀번호입니다. 이 키는 Cloudflare에서 키를 보관하는 곳인 **Secrets Store**에 넣습니다. 한번 저장한 키는 대시보드에도 명령에도 다시 나오지 않습니다. 키를 넣은 본인에게도 마찬가지입니다.

먼저 Cloudflare의 명령 도구인 Wrangler를 내 계정에 연결하세요. 브라우저에 페이지가 열리고 허락을 구합니다.

```
npx wrangler login
```

잘 되었는지 확인하세요.

```
npx wrangler whoami
```

**잘 되었다면** 내 계정의 이름과 `place.json`의 `account` 줄에 쓴 ID가 나옵니다. ID가 보이지 않으면 다른 계정으로 로그인한 것입니다.

이제 Secrets Store가 필요합니다. 계정 하나에 하나만 둘 수 있으니 이미 있는지부터 확인하세요.

```
npx wrangler secrets-store store list --remote
```

목록에 나오면 그 ID를 쓰세요. `List request returned no stores`라는 답이 나오면 새로 만드세요.

```
npx wrangler secrets-store store create "my-board" --remote
```

**잘 되었다면** Secrets Store의 ID가 나옵니다. 글자와 숫자가 길게 이어져 있습니다. `place.json`의 `vault` 줄로 가서 `store` 뒤에 있는 0을 지우고 그 자리에 ID를 쓰세요.

이제 키의 이름을 정하세요. `resend__my-board`처럼 빈칸이 없어야 합니다. 같은 `vault` 줄에서 `resend__example-com`을 지우고 그 자리에 이름을 쓰세요. 파일의 더 위쪽에 내 주소를 쓴 `mail` 줄은 그대로 둡니다. 그다음 Resend로 가서 **API Keys**를 열고 **Create API Key**를 고르세요. 키로 메일만 보낼 수 있도록 권한은 **Sending access**를 고르고 키를 복사하세요. Resend는 키를 한 번만 보여 줍니다.

다음 명령에서 `<ID of the store>`를 꺾쇠까지 지우고 방금 쓴 ID를 넣으세요. 따옴표는 남겨 두세요. 키 이름을 다르게 지었다면 `resend__my-board`도 바꾸세요.

```
npx wrangler secrets-store secret create "<ID of the store>" --name "resend__my-board" --scopes workers --remote
```

명령이 값을 물으면 키를 붙여 넣고 Enter 키를 누르세요. 붙여 넣은 값은 화면에 나오지 않습니다. **잘 되었다면** `Created secret!`이 나옵니다. 터미널은 입력한 명령을 기억하므로 명령 안에는 키를 쓰지 마세요.

## 6. 저장소 만들기

파일은 R2에 저장합니다. Cloudflare는 R2의 폴더를 버킷이라고 부릅니다. 버킷은 네 개가 필요합니다. 두 개는 운영 중인 BBS에 쓰고 이름이 `-next`로 끝나는 두 개는 연습용 BBS에 씁니다.

지금부터 `ll-bbs`로 시작하는 이름은 모두 나온 그대로 입력하세요. 코드가 쓰는 이름이며 회원에게는 보이지 않습니다.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

`copies` 버킷에는 야간 백업이 들어갑니다. 오래된 백업을 삭제하도록 Cloudflare에 알려 주세요. 운영 중인 BBS의 백업은 30일 뒤에, 연습용 BBS의 백업은 하루 뒤에 삭제합니다.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**잘 되었다면** 대시보드의 **R2 Object Storage**에 이름 네 개가 보입니다. `copies` 버킷 두 개를 열어 방금 넣은 삭제 규칙이 저마다 있는지 확인하세요. `files` 버킷 두 개에는 이런 규칙이 있으면 안 됩니다. 회원들의 사진과 문서가 삭제됩니다.

## 7. 비밀 값 설정하기

BBS는 이메일 주소를 암호화하고 세션에 서명할 때 비밀 값을 씁니다. 비밀 값은 대부분 긴 무작위 문자열입니다. 다음 명령을 실행하면 무작위 문자열이 하나 나옵니다.

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

아래 표에 “무작위 문자열”이라고 나올 때마다 이 명령을 다시 실행해 새로 만드세요. 같은 문자열을 두 번 쓰지 말고 만들 때마다 비밀번호 관리 프로그램에 저장하세요.

아래 명령에는 비밀 값을 받는 프로그램의 이름이 들어 있습니다. `ll-bbs`는 BBS이고 `ll-bbs-seal`은 이메일 주소를 암호화하고 메일을 보내는 프로그램입니다. 연습용 BBS에서는 `ll-bbs-stand-in-next`가 Resend를 대신합니다.

> [!IMPORTANT]
> `NAMES_SECRET_1`은 회원들의 이메일 주소를 암호화합니다. 이 값을 잃어버리면 그 주소들은 다시 읽지 못합니다. 다른 일을 하기 전에 먼저 저장하세요.

운영할 BBS에는:

| 명령 | 붙여 넣을 것 |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | 무작위 문자열 |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | 다른 무작위 문자열 |
| `npx wrangler secret put OPERATORS --name ll-bbs` | 내 이메일 주소. 운영자가 여러 명이면 주소를 쉼표로 나눕니다 |
| `npx wrangler secret put INVITED --name ll-bbs` | BBS를 열기 전에 가입할 수 있는 주소들. 쉼표로 나눕니다. 이 명령은 건너뛰어도 됩니다 |

연습용 BBS에는(무작위 문자열은 모두 새로 만드세요):

| 명령 | 붙여 넣을 것 |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | 무작위 문자열 |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | 다른 무작위 문자열 |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | 내 이메일 주소 |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | 또 다른 무작위 문자열 |

다섯 프로그램 모두 첫 명령에서는 “There doesn’t seem to be a Worker called…”라는 말이 나옵니다. 그 이름의 Worker가 아직 없다는 뜻이고 새로 만들지 묻습니다. y를 입력해 그렇다고 답하세요. 빈 Worker가 생기고 내용은 8단계에서 채워집니다.

확인하려면 프로그램마다 목록을 요청하세요. **잘 되었다면** 비밀 값의 이름이 나옵니다. 값 자체는 나오지 않습니다.

```
npx wrangler secret list --name ll-bbs
npx wrangler secret list --name ll-bbs-seal
npx wrangler secret list --name ll-bbs-next
npx wrangler secret list --name ll-bbs-seal-next
npx wrangler secret list --name ll-bbs-stand-in-next
```

## 8. 연습용 BBS 올리기

새 버전은 언제나 연습용 BBS에 먼저 올립니다. 연습용 BBS에는 주소와 데이터가 따로 있고 실제 메일은 절대 나가지 않습니다.

![새 버전은 내 컴퓨터에서 연습용 BBS로, 그다음 운영 중인 BBS로 갑니다. 이전 버전으로 되돌릴 수도 있습니다](pictures/release.png)

시험 실행부터 하세요. Cloudflare에는 아무것도 보내지 않습니다. BBS를 빌드하고 테스트를 실행하므로 몇 분 걸립니다.

```
node publish.mjs next --dry-run
```

**잘 되었다면** 끝부분에 `Nothing was sent.`가 나옵니다. 검사를 모두 통과했다는 뜻입니다. 준비되지 않은 것이 있으면 `refused`와 함께 고칠 것의 목록이 나옵니다.

이제 연습용 BBS를 온라인에 올리세요. 이 명령에서 `next`는 연습용 BBS를 가리키고 `--first`는 이 주소에 앞선 버전이 없다는 뜻입니다. 아래 줄을 그대로 입력하세요.

```
node publish.mjs next --go --first "a new board"
```

`refused`라는 답이 나오면 온라인에 올라간 것은 없습니다. 준비되지 않은 것이 모두 나오니 한꺼번에 고치고 명령을 다시 실행하세요.

브라우저에서 연습용 BBS의 주소를 여세요. 새 주소는 열리기까지 몇 분이 걸리기도 합니다. **잘 되었다면** 내가 정한 이름이 붙은 BBS가 열립니다. 방문자로 둘러보며 창이 잘 열리는지 확인하세요.

온라인에 올린 이 연습용 BBS에는 로그인하지 못합니다. 로그인 메일이 밖으로 나가지 않고 이 프로젝트에는 그 메일을 읽는 명령도 없기 때문입니다. 회원으로 써 보고 싶다면 [1단계](#1-내-컴퓨터에서-먼저-써-보기)처럼 내 컴퓨터에서 예시 회원으로 로그인하세요.

## 9. 운영 시작하기

연습용 BBS가 괜찮아 보이면 같은 버전을 운영할 BBS에 올리세요.

```
node publish.mjs live --go --first "a new board"
```

BBS의 주소를 열고 **접속…** 버튼을 누른 다음 `OPERATORS`에 넣은 주소를 입력하세요. 링크가 든 메일이 옵니다. 링크를 열고 닉네임을 정하세요. 이제 BBS의 첫 회원입니다.

**잘 되었다면** 메뉴에 **서비스 → 운영자 콘솔**이 보입니다. BBS가 나를 운영자로 알아본다는 뜻입니다.

두 BBS 모두 첫 버전이 생겼으니 `--first`는 이제 쓰지 않습니다. 앞으로는 새 버전을 연습용 BBS에 올려 살펴본 다음 운영 중인 BBS에 올리세요.

```
node publish.mjs next --go
node publish.mjs live --go
```

## 10. BBS 열기

지금은 나와 `INVITED`에 넣은 주소로만 가입할 수 있습니다. 모두에게 열기 전에 네 가지를 하세요.

1. BBS 주소 끝에 `/terms`와 `/privacy`를 차례로 붙여 두 페이지를 읽으세요. 이 소프트웨어가 어떻게 작동하는지 설명하는 글입니다. 나라의 법에 따라 더 필요한 내용이 있을 수 있습니다.
2. 방문자가 읽을 것이 있도록 게시판 한두 곳에 첫 글을 쓰세요. 게시판은 BBS의 토론이 이루어지는 곳입니다.
3. 두세 사람을 초대해 로그인해 달라고 부탁하세요. 명령은 바로 아래에 있습니다.
4. 운영자 안내서의 [날마다 하는 일](operator.md#날마다-하는-일)을 읽으세요. 첫 신고가 들어왔을 때 무엇을 할지 알게 됩니다.

사람들을 초대하려면 첫째 명령을 입력하고 주소를 모두 붙여 넣으세요. 주소는 쉼표로 나눕니다. 새 목록이 이전 목록을 대신하므로 매번 모두의 주소를 넣으세요. 둘째 명령은 바뀐 것을 기록합니다. 이 명령을 빠뜨리면 다음 배포가 거절됩니다.

```
npx wrangler secret put INVITED --name ll-bbs
node publish.mjs live --note "new invitations" --only bbs --go
```

BBS를 열 준비가 되면 `place.json`의 `vars` 줄에서 `closed`를 `open`으로 바꾸세요.

```
"OPENING": "open"
```

그다음 9단계 끝에 있는 명령 두 개로 두 BBS에 모두 올리세요. BBS가 문을 연 날짜를 기록합니다. 그때부터 누구나 가입할 수 있습니다.

## 문제가 생겼을 때

| 보이는 것 | 대개의 뜻 | 할 일 |
|---|---|---|
| `command not found: npx` 또는 `node` | Node.js가 없거나 설치하는 동안 터미널이 열려 있었습니다 | 터미널을 닫았다가 다시 여세요. 그래도 안 되면 Node.js 24를 설치하세요 |
| Windows에서 `npm.ps1 cannot be loaded` | PowerShell이 이런 종류의 스크립트를 허용하지 않습니다 | `npm` 대신 `npm.cmd`를, `npx` 대신 `npx.cmd`를 입력하세요 |
| `BBS_PLACE names no file` 또는 파일이 `does not exist` | 터미널이 설정 파일의 위치를 모르거나 지금 `board` 폴더에 있지 않습니다 | `board` 폴더로 간 다음 4단계의 `BBS_PLACE` 줄을 다시 입력하세요 |
| `the file of the place is not JSON` | `place.json`에 쉼표나 따옴표가 빠졌거나 둥근 따옴표가 들어갔습니다 | 예시 파일과 한 줄씩 비교하세요 |
| 목록이 딸린 `refused` | 준비되지 않은 설정이 있습니다 | 목록을 한 줄씩 읽으세요. 무엇이 빠졌는지 나옵니다 |
| 연습용 BBS의 주소가 열리지 않음 | 새 주소가 아직 인터넷에 다 퍼지지 않았습니다 | 10분 기다린 다음 휴대전화로 열어 보세요 |
| 서비스가 준비되지 않았다는 페이지 (503) | 비밀 값이 빠졌습니다 | `ll-bbs`와 `ll-bbs-seal`에 `secret list` 명령을 실행하고 이름을 7단계와 비교하세요 |
| 로그인 메일이 오지 않음 | Resend가 도메인을 확인하지 않았거나 키가 틀렸거나 메일이 스팸함에 있습니다 | [로그인 메일이 오지 않을 때](operator.md#로그인-메일이-오지-않을-때)를 따라 하세요 |
| 외국에 있는 사람에게 그 나라에서는 BBS가 닫혀 있다고 나옴 | 코드가 러시아, 벨라루스, 이란, 북한, 쿠바, 시리아, Tor 네트워크에서 오는 방문을 거절합니다 | [countries.ts](../../workers/bbs/src/public/countries.ts)의 목록을 보세요 |
| 메뉴에 운영자 콘솔이 없음 | `OPERATORS`에 넣은 주소와 로그인한 주소가 다릅니다 | [운영자 추가하기와 빼기](operator.md#운영자-추가하기와-빼기)에 나온 대로 고치세요 |

그래도 풀리지 않으면 [버그 신고 양식](../../.github/ISSUE_TEMPLATE/fault.md)으로 이슈를 여세요. 어느 단계였는지 쓰고 화면에 나온 메시지를 복사해 넣으세요. 키, 비밀 값, 로그인 링크는 절대 붙여 넣지 마세요.

## 지출 확인하기

첫날에 해 두세요. Cloudflare 대시보드에서 **Manage Account → Billing → Billable Usage**를 열고 **Budget alerts**를 고르세요. 새 계정에는 10달러 알림이 이미 있는 경우가 많습니다. 없으면 **Set Budget Alert**를 고르고 금액을 입력하세요. 그 금액에 이르면 Cloudflare가 메일을 보내고 BBS는 계속 작동합니다. 계산은 하루에 한 번 하므로 메일이 하루 늦게 오기도 합니다.

**Billing → Spend limits**에서는 Workers와 Durable Objects의 한도를 정합니다. **Block usage**를 켜면 한도에 이르렀을 때 BBS가 답을 멈춥니다. 차단되기까지 시간이 조금 걸리므로 [청구 금액이 한도를 넘기도 합니다](https://developers.cloudflare.com/billing/manage/spend-management/). BBS에는 대개 알림이 더 알맞습니다.

한 달에 한 번 청구서와 [텔레메트리](telemetry.md)를 비교하세요. 둘이 비슷하게 오르내리면 정상입니다.

---

다음에 읽을 글: [날마다 BBS 돌보기](operator.md#날마다-하는-일) · [텔레메트리](telemetry.md) · [용어집](glossary.md) · [문서 목차](contents.md)

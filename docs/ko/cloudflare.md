# 내 BBS 열기, 한 단계씩

> [영어 원문](../cloudflare.md)을 옮긴 글입니다. 내용이 서로 다르면 영어 원문을 따릅니다. 한국어 사용자의 감수를 아직 받지 않았습니다.

이 안내서는 비어 있는 Cloudflare 계정에서 시작해 내 이름이 걸린 BBS까지 함께 갑니다. Cloudflare를 써 본 적이 없고 터미널도 거의 열지 않는 사람을 위해 썼습니다. 단계마다 무엇을 위한 일인지, 무엇을 입력하는지, 무엇이 보여야 하는지 알려 줍니다. 어느 단계에서든 멈추었다가 다른 날 이어서 해도 됩니다.

![세 묶음으로 나눈 열 단계: 준비하기, 사무실 차리기, 문 열기](pictures/set-up.png)

**이 페이지의 내용:** [드는 비용](#드는-비용) · [준비할 것](#준비할-것) · [낱말](#시작하기-전에-알아-둘-낱말-여덟-개) · [1. 내 컴퓨터에서 해 보기](#1-내-컴퓨터에서-해-보기) · [2. 계정 두 개](#2-계정-두-개-만들기) · [3. 도메인](#3-도메인-마련하기) · [4. 장소 파일](#4-장소-파일-채우기) · [5. 금고](#5-금고에-메일-키-넣기) · [6. 보관실](#6-보관실-만들기) · [7. 비밀 값](#7-비밀-값-넣기) · [8. 온라인에서 연습하기](#8-온라인에서-연습하기) · [9. 운영 시작하기](#9-운영-시작하기) · [10. 문 열기](#10-문-열기) · [문제가 생겼을 때](#문제가-생겼을-때) · [지출 지켜보기](#지출-지켜보기)

## 드는 비용

돈이 드는 이야기는 여기에만 나오므로 이 부분을 먼저 읽으세요. 아래는 2026년 12월 28일에 확인한 Cloudflare의 가격이며 단위는 미국 달러입니다.

| 항목 | 가격 | 작은 BBS가 쓰는 양 |
|---|---|---|
| Workers Paid 요금제 | 계정 전체에 한 달 5달러 | 요금제에 한 달 1,000만 건의 요청이 들어 있습니다 |
| 서류함 (Durable Objects) | 한 달에 요청 100만 건, 읽은 행 250억 개, 쓴 행 5,000만 개, 5 GB까지 포함 | 대개 기본 제공량 안에 듭니다 |
| 보관실 (R2) | 처음 10 GB는 무료. 그다음부터 GB마다 한 달 0.015달러이고 2027년에 시작하는 구독은 0.0185달러 | 회원들이 파일을 많이 보내기 전까지는 무료입니다 |
| 도메인 | 이름에 따라 다르며 1년 단위로 냅니다 | 도메인 한 개 |
| 메일 (Resend) | [Resend의 가격 페이지](https://resend.com/pricing)를 보세요 | 로그인할 때마다 메일 한 통 |

BBS의 집계 부분이 무료 요금제에 없는 기능을 쓰므로 유료 요금제가 필요합니다. 친구들끼리 쓰는 BBS라면 5달러와 도메인 값을 예상하면 됩니다. 모든 종류의 BBS를 재 본 것은 아니므로 첫 달에는 내 청구서를 직접 살펴보세요. 규모가 아주 큰 경우로는 [용량 안내](../capacity.md)에서 회원 100,000명일 때 한 달에 약 487달러로 추정합니다.

현재 가격은 Cloudflare의 페이지에 있습니다: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/).

## 준비할 것

2단계 전에 아래를 모아 두면 도중에 무언가를 찾느라 멈추지 않아도 됩니다.

- [ ] 프로그램을 설치해도 되는 컴퓨터와 그 안의 Node.js 24와 git
- [ ] 첫 운영자가 될 이메일 주소. 실제로 메일을 읽는 주소여야 합니다
- [ ] Workers 요금제와 R2에 쓸 결제 카드
- [ ] BBS의 이름과 BBS가 자리 잡을 도메인
- [ ] 이미 도메인이 있다면 그 도메인을 산 회사의 비밀번호
- [ ] 7단계의 비밀 값을 보관할 비밀번호 관리 프로그램

나중에 다시 왔을 때를 위해 [요약표](cheat-sheet.md)에 모든 명령을 한 페이지로 모아 두었습니다.

## 시작하기 전에 알아 둘 낱말 여덟 개

Cloudflare에는 고유한 용어가 있습니다. BBS를 사무실이라고 생각하면 낱말 하나하나가 익숙한 물건이 됩니다.

![Cloudflare 용어 여덟 개와 사무실에서 저마다 차지하는 자리](pictures/cloudflare-words.png)

다른 낱말은 [용어집](glossary.md)에 있습니다.

## 1. 내 컴퓨터에서 해 보기

*무료이고 계정도 필요 없습니다.*

[내 컴퓨터에서 실행하기](README.md#내-컴퓨터에서-실행하기)를 따라 하세요. Node.js와 git을 설치하고 BBS를 복사한 다음 가상의 회원으로 둘러보게 됩니다. 이렇게 하면 컴퓨터가 준비되었는지 확인할 수 있고 앞으로 온라인에 올릴 것이 무엇인지도 미리 볼 수 있습니다.

**보여야 하는 것:** Alex Grant의 바탕 화면입니다. 다 둘러보았으면 터미널에서 Ctrl+C를 눌러 멈추세요.

**터미널을 쓰는 법.** 한 줄을 입력하고 Enter 키를 누른 다음 프롬프트가 돌아오기를 기다렸다가 다음 줄을 입력합니다. 아래의 모든 명령은 `board` 폴더 안에서 입력합니다. 터미널을 닫았다면 다시 열고 먼저 `cd board`를 입력하거나 `cd` 뒤에 폴더의 경로를 붙여 입력하세요.

## 2. 계정 두 개 만들기

**Cloudflare**는 BBS를 움직입니다. [dash.cloudflare.com](https://dash.cloudflare.com)에서 계정을 만드세요. 그다음 대시보드에서 두 가지를 고르세요.

1. **Workers & Pages**를 열고 요금제를 찾아 **Workers Paid**를 고르세요.
2. **R2 Object Storage**를 열고 사용하도록 켜세요. 처음 10 GB는 무료지만 Cloudflare는 결제 카드를 요구합니다.

**Resend**는 로그인 메일을 배달합니다. [resend.com](https://resend.com)에서 계정을 만드세요. 앞으로 두 번 더 돌아오게 되니 페이지는 열어 두세요.

두 계정 모두 2단계 로그인을 켜세요. 이 계정에 들어갈 수 있는 사람은 BBS를 마음대로 다룰 수 있습니다.

## 3. 도메인 마련하기

도메인은 `example.com`처럼 사람들이 입력하는 주소입니다. BBS는 그 앞에 이름을 붙인 `bbs.example.com` 같은 주소에 자리 잡습니다.

**도메인이 없다면** Cloudflare 대시보드의 도메인 등록 메뉴에서 사세요. 그러면 이미 연결된 상태이므로 Resend 부분으로 넘어가면 됩니다.

**다른 회사에서 산 도메인이 있다면** 다음과 같이 연결하세요.

1. 대시보드에서 **Onboard a domain**을 고르고 `www` 없이 도메인을 입력하세요.
2. **Free** 요금제를 고르세요. 이것으로 충분하며 2단계의 Workers 요금제와는 별개입니다.
3. Cloudflare가 찾아낸 레코드를 보여 줍니다. 지금 쓰는 회사의 레코드와 비교하세요. 이 도메인을 이미 이메일이나 사이트에 쓰고 있다면 빠진 것이 없는지 확인하세요. 앞으로는 여기에 있는 레코드가 효력을 갖습니다.
4. Cloudflare가 `ada.ns.cloudflare.com`처럼 생긴 *네임서버* 두 개를 알려 줍니다. 도메인을 산 회사로 가세요. DNSSEC이라는 설정이 켜져 있으면 끄세요. 그다음 네임서버를 Cloudflare가 준 두 개로 바꾸세요.
5. 도메인에 **Active**가 표시될 때까지 기다리세요. 대개 몇 분이면 되지만 하루가 걸릴 수도 있습니다.

**그다음 Resend에 도메인을 알려 주세요.** Resend에서 도메인을 추가하세요. 그러면 DNS 레코드 몇 개가 나옵니다. 이 레코드는 도메인의 주인임을 증명하고 메일이 받은편지함에 잘 들어가도록 돕습니다. Cloudflare에서 도메인을 열고 **DNS**로 들어가 레코드를 하나씩 Resend에 나온 그대로 추가하세요. Resend로 돌아가 확인을 요청하세요.

**보여야 하는 것:** Cloudflare의 “Active”와 Resend의 “Verified”입니다. 둘 다 보이기 전에는 다음으로 넘어가지 마세요. 확인되지 않은 도메인의 메일은 나가지 않습니다.

## 4. 장소 파일 채우기

BBS는 자기가 어디에 자리 잡을지 알아야 합니다. 그 정보는 작은 파일 하나에 적습니다. 이 파일은 내 컴퓨터에, `board` 폴더 바깥에 둡니다. 나중에 BBS를 업데이트해도 이 파일은 그대로입니다.

1. `board` 옆에 폴더를 하나 만드세요. 예를 들면 `my-board`입니다.
2. `tools/release/place.example.json`을 그 안에 복사하고 사본의 이름을 `place.json`으로 하세요.
3. 일반 텍스트 편집기로 열고 다음 줄을 바꾸세요.

| 줄 | 쓸 내용 |
|---|---|
| `account` | Cloudflare 계정의 번호. 대시보드에서 Ctrl+K(Mac에서는 Cmd+K)를 누르고 **Copy account ID**를 찾으세요 |
| `host` | BBS의 주소. 예: `bbs.example.com` |
| `practice` | 예행연습용 주소. 예: `bbs-next.example.com`. `host`와 달라야 합니다 |
| `mail` | 메일을 보내는 이름과 주소. 예: `My Board <bbs@example.com>`. 도메인은 Resend가 확인한 것이어야 합니다 |
| `vars` | BBS의 이름, 운영하는 사람, 사람들이 연락할 수 있는 페이지. `OPENING`은 지금은 `closed`로 두세요 |
| `portal` | 운영 중인 BBS에서 그래프를 보려면 이 줄 전체를 `"telemetry": { "live": true },`로 바꾸세요. 이미 포털을 운영하고 있을 때만 포털 줄도 함께 남겨 두세요 |
| `vault` | 5단계에서 채웁니다 |

글자로 된 값은 모두 곧은 따옴표 사이에 그대로 두고 마지막 줄을 뺀 모든 줄은 쉼표로 끝나야 합니다. 이 파일에는 키가 없습니다. 앞으로도 넣지 마세요.

이제 터미널에 파일이 어디 있는지 알려 주세요. `<your folder>`를 `my-board` 폴더의 전체 경로로 바꾸세요.

Mac이나 Linux에서:

```sh
export BBS_PLACE="<your folder>/place.json"
```

Windows의 PowerShell에서:

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

터미널을 닫으면 이 내용은 잊힙니다. 돌아올 때마다 다시 입력하세요.

## 5. 금고에 메일 키 넣기

BBS가 Resend에 메일 배달을 부탁하려면 키가 필요합니다. 키는 Cloudflare의 금고인 **Secrets Store**에 바로 넣습니다. 한번 넣으면 나를 포함해 아무도 다시 읽을 수 없습니다.

먼저 Cloudflare의 도구가 내 계정에 들어가도록 허용하세요. 브라우저에 페이지가 열리고 허락을 구합니다.

```
npx wrangler login
```

잘 되었는지 확인하세요.

```
npx wrangler whoami
```

**보여야 하는 것:** 내 계정의 이름과 `place.json`의 `account`에 적은 번호입니다. 번호가 다르면 다른 계정으로 로그인한 것입니다.

다음으로 금고를 만드세요. 계정 하나에 금고는 하나뿐입니다. 이미 있다면 이 줄은 건너뛰고 있는 금고의 번호를 쓰세요. 번호는 `npx wrangler secrets-store store list --remote`로 찾을 수 있습니다.

```
npx wrangler secrets-store store create "my-board" --remote
```

**보여야 하는 것:** 긴 번호, 곧 금고의 ID입니다. `place.json`의 `vault.store`에 적으세요.

이제 키의 이름을 정하세요. `resend__my-board`처럼 띄어쓰기가 없어야 합니다. 그 이름을 `vault.mail`에 적으세요. 그다음 Resend로 가서 보내기만 할 수 있는 API 키를 만들고 복사하세요. Resend는 키를 한 번만 보여 줍니다.

다음 명령에서 `<number of the store>` 자리에는 금고의 ID를 넣으세요. 키에 다른 이름을 붙였다면 `resend__my-board` 자리에 그 이름을 넣으세요.

```
npx wrangler secrets-store secret create "<number of the store>" --name "resend__my-board" --scopes workers --remote
```

명령이 값을 물어봅니다. 그 자리에 키를 붙여 넣고 Enter 키를 누르세요. 터미널은 입력한 것을 기억하므로 명령 안에는 키를 넣지 마세요.

## 6. 보관실 만들기

BBS에는 버킷 네 개가 필요합니다. 두 개는 운영 중인 BBS에 쓰고 두 개는 예행연습에 씁니다.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

그다음 오래된 사본을 치우도록 Cloudflare에 알려 주세요. 운영 중인 BBS의 사본은 30일 뒤에, 예행연습의 사본은 하루 뒤에 사라집니다.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**보여야 하는 것:** **R2 Object Storage** 아래의 이름 네 개입니다. 이름에 `copies`가 들어간 버킷 두 개를 열어 저마다 규칙이 있는지 확인하세요. `files` 버킷 두 개에는 이런 규칙이 절대 있으면 안 됩니다. 회원들의 사진이 그곳에 있기 때문입니다.

## 7. 비밀 값 넣기

비밀 값은 Worker 하나만 읽을 수 있는 설정입니다. BBS는 비밀 값 몇 개로 주소를 봉인하고 세션에 서명합니다. 비밀 값은 무작위 문자로 된 긴 줄입니다. 다음 명령이 한 줄을 만들어 줍니다.

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

무작위 줄이 필요한 비밀 값마다 명령을 다시 실행하세요. 같은 줄을 두 번 쓰지 말고 만들 때마다 비밀번호 관리 프로그램에 저장하세요.

> [!IMPORTANT]
> `NAMES_SECRET_1`은 회원들의 이메일 주소를 봉인합니다. 이 값을 잃어버리면 BBS는 더 이상 주소를 열 수 없고 누구도 되살릴 수 없습니다. 다른 일을 하기 전에 먼저 저장하세요.

운영할 BBS에는:

| 명령 | 붙여 넣을 것 |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | 무작위 줄 |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | 다른 무작위 줄 |
| `npx wrangler secret put OPERATORS --name ll-bbs` | 내 이메일 주소. 운영자가 여러 명이면 주소 사이에 쉼표를 넣으세요 |
| `npx wrangler secret put INVITED --name ll-bbs` | 문을 열기 전에 들어올 수 있는 주소들. 쉼표로 나눕니다. 건너뛰어도 됩니다 |

예행연습에는 다른 무작위 줄을 쓰세요.

| 명령 | 붙여 넣을 것 |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | 무작위 줄 |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | 다른 무작위 줄 |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | 내 이메일 주소 |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | 또 다른 무작위 줄 |

처음에는 Wrangler가 “There doesn’t seem to be a Worker called…”라고 말하며 새로 만들지 물어봅니다. 그렇다고 답하세요. 빈 Worker가 만들어지고 내용은 배포할 때 채워집니다.

**보여야 하는 것:** 목록을 요청하면 이름만 나오고 값은 절대 나오지 않습니다.

```
npx wrangler secret list --name ll-bbs
```

## 8. 온라인에서 연습하기

모든 버전은 먼저 예행연습을 거칩니다. 예행연습에는 주소와 서류함이 따로 있고 대역 프로그램이 메일 서비스 역할을 맡으므로 실제 메일은 나가지 않습니다.

![버전은 내 컴퓨터에서 연습용 BBS로, 그다음 운영 중인 BBS로 가며 되돌릴 수도 있습니다](pictures/release.png)

먼저 아무것도 보내지 않는 시험 실행을 하세요. BBS를 빌드하고 테스트를 모두 돌리므로 몇 분 기다려야 합니다.

```
node publish.mjs next --dry-run
```

**보여야 하는 것:** 끝부분의 `Nothing was sent.`입니다. 그다음 예행연습을 배포하세요.

```
node publish.mjs next --go --first "a new board"
```

명령이 `refused`라고 답하면 모든 이유를 쉬운 말로 한꺼번에 알려 줍니다. 고친 다음 다시 실행하세요. 온라인에 올라간 것은 아무것도 없습니다.

브라우저에서 연습용 주소를 여세요. 새 주소는 답하기까지 몇 분이 걸릴 수 있습니다. BBS가 보여야 합니다.

## 9. 운영 시작하기

예행연습이 괜찮아 보이면 같은 버전을 운영할 BBS에 배포하세요.

```
node publish.mjs live --go --first "a new board"
```

내 주소를 열고 **접속…**을 고른 다음 `OPERATORS`에 넣은 주소를 입력하세요. 이번에는 실제 메일이 나갑니다. 메일의 링크를 따라가 닉네임을 정하면 BBS의 첫 회원이 됩니다.

**보여야 하는 것:** 메뉴의 **서비스 → 운영자 콘솔**입니다. BBS가 나를 운영자로 알아본다는 뜻입니다.

`--first`는 이번 한 번만 쓰세요. 다음 버전부터는 `node publish.mjs next --go`로 보낸 다음 `node publish.mjs live --go`로 보냅니다.

## 10. 문 열기

BBS는 아직 닫혀 있습니다. 나와 `INVITED`에 넣은 주소만 가입할 수 있습니다. 시간을 들여 다음 네 가지를 하세요.

1. 내 BBS의 `/terms`와 `/privacy`를 읽으세요. 이 코드가 어떻게 움직이는지 설명하는 글이며 나라의 법에 따라 더 필요한 내용이 있을 수 있습니다.
2. 방문자가 빈방을 보지 않도록 토론 한두 곳에 첫 글을 쓰세요.
3. `INVITED`로 두세 사람을 초대하고 로그인하는 모습을 지켜보세요.
4. 첫 신고에 놀라지 않도록 운영자 안내서의 [날마다 하는 일](operator.md#날마다-하는-일)을 읽으세요.

그다음 `place.json`에서 단어 하나를 바꾸세요.

```
"OPENING": "open"
```

`next`에, 이어서 `live`에 다시 배포하세요. BBS가 문을 연 날짜를 적고 누구나 가입할 수 있게 됩니다.

## 문제가 생겼을 때

| 보이는 것 | 대개의 뜻 | 할 일 |
|---|---|---|
| `command not found: npx` 또는 `node` | Node.js가 없거나 설치하는 동안 터미널이 열려 있었습니다 | 터미널을 닫았다가 다시 열고 그래도 안 되면 Node.js 24를 설치하세요 |
| Windows에서 `npm.ps1 cannot be loaded` | PowerShell이 이런 종류의 스크립트를 허용하지 않습니다 | `npm` 자리에 `npm.cmd`를, `npx` 자리에 `npx.cmd`를 입력하세요 |
| `BBS_PLACE names no file` | 터미널이 장소 파일의 위치를 잊었습니다 | 4단계의 줄을 다시 입력하세요 |
| `the file of the place is not JSON` | 쉼표나 따옴표가 빠졌거나 따옴표가 둥근 모양입니다 | 파일을 예시와 한 줄씩 비교하세요 |
| 목록이 딸린 `refused` | 설정에 준비되지 않은 것이 있습니다 | 한 줄씩 읽으세요. 무엇이 빠졌는지 나옵니다 |
| 연습용 주소가 열리지 않음 | 새 주소가 아직 모든 곳에 알려지지 않았습니다 | 10분 기다린 다음 휴대전화로 열어 보세요 |
| 서비스가 준비되지 않았다는 페이지 (503) | 비밀 값이 빠졌습니다 | `ll-bbs`와 `ll-bbs-seal`에 `secret list` 명령을 실행하고 7단계와 비교하세요 |
| 메일이 오지 않음 | 도메인이 Resend에서 확인되지 않았거나 키가 틀렸거나 메일이 스팸함에 있습니다 | [로그인 메일이 오지 않을 때](operator.md#로그인-메일이-오지-않을-때)를 따라 하세요 |
| 외국에 있는 사람에게 그 나라에서는 BBS가 닫혀 있다고 나옴 | 코드가 일곱 곳에서 오는 접속을 거절합니다: 러시아, 벨라루스, 이란, 북한, 쿠바, 시리아, Tor 네트워크 | 목록은 [countries.ts](../../workers/bbs/src/public/countries.ts)에 있습니다 |
| 운영자 콘솔이 없음 | `OPERATORS`에 넣은 주소와 로그인한 주소가 다릅니다 | [운영자 추가하기와 빼기](operator.md#운영자-추가하기와-빼기)에 나온 대로 고치세요 |

그래도 풀리지 않으면 [고장 신고 양식](../../.github/ISSUE_TEMPLATE/fault.md)으로 이슈를 여세요. 어느 단계였는지 쓰고 화면에 나온 메시지를 복사해 넣으세요. 키, 비밀 값, 로그인 링크는 절대 붙여 넣지 마세요.

## 지출 지켜보기

첫날에 하세요. Cloudflare 대시보드에서 **Manage Account → Billing → Billable Usage**를 열고 **Budget alerts**를 고르세요. 새 계정에는 Cloudflare가 10달러 알림을 만들어 두는 경우가 많습니다. 알림이 없으면 **Set Budget Alert**를 고르고 금액을 입력하세요. 알림은 이메일을 보내 줄 뿐 아무것도 멈추지 않습니다. Cloudflare는 하루에 한 번 계산하므로 이메일이 하루 늦을 수 있습니다.

더 강한 도구는 **Billing → Spend limits**에 있으며 Workers와 Durable Objects에 쓸 수 있습니다. **Block usage**를 켜면 한도에 이르렀을 때 BBS가 답을 멈춥니다. 차단이 효력을 내기 전에 지출이 조금 더 생길 수 있으므로 한도가 [최대 청구 금액을 보장하지는 않습니다](https://developers.cloudflare.com/billing/manage/spend-management/). 대부분의 BBS에는 알림이 더 잘 맞습니다.

한 달에 한 번 청구서를 [텔레메트리](telemetry.md)와 비교하세요. 둘은 함께 움직여야 합니다.

---

다음: [BBS 돌보기](operator.md#날마다-하는-일) · [텔레메트리](telemetry.md) · [용어집](glossary.md) · [목차](contents.md)

# Security

## Report a vulnerability

Use « Report a vulnerability » in the Security tab of this repository. Your report stays private between you and the people who maintain the board. Please don’t open a public issue for a fault that could harm the members of a board.

Tell us which address or file has the fault, what you did, what you saw, and the commit you tested. For a board that’s online, include its [version and tag](docs/operator.md#check-the-running-version). Leave out session cookies, sign-in links, names, addresses and private messages.

We answer in the same place. Each repair comes with a test that fails without it.

## Test on your own computer

Use the [practice board](README.md#run-it-on-your-own-computer) and its sample accounts for security tests. Please leave live boards alone: don’t flood them, test another person’s account or read somebody else’s data.

## Service access

This table lists who can use each service, and what makes it stop answering.

| Service | Who can use it | What stops it |
|---|---|---|
| [Board](workers/bbs/src/index.ts) | Everybody, through its [routes](docs/architecture.md#request-path) | If `SESSION_SECRET_1` or `OPERATORS` is missing or empty, every route answers 503, including public pages and `/health`. A visitor from a refused country gets 403, except on `/health` |
| [Seal](workers/seal/src/index.ts) | Only the board. It has no public address | Without `NAMES_SECRET_1` or the `RESEND_KEY` binding, it refuses everything, including new sign-in links and address bars. Sessions that are already open can still work. If the binding exists but the Secrets Store can’t supply the key, emails can’t be sent. See [When a sign-in email doesn’t arrive](docs/operator.md#when-a-sign-in-email-doesnt-arrive) |
| [Telemetry](workers/telemetry/src/index.ts) | Only the board, for the nightly totals and the graphs. It has no public address. In the [console](workers/bbs/src/ops/telemetry.ts), a person needs the operator’s right `operate` | Without its binding, the window is closed |
| [Portal](workers/bbs/src/agent/portal.ts) | The board, through a private connection. Each connected agent belongs to the [member who connected it](docs/areas/agent.md) | Without that connection, requests to the portal fail |
| [Practice stand-in](workers/stand-in/src/index.ts) | The practice tool, which can read test emails and calls and choose the answers. Use sample data only | The practice key store needs `SEED` |

## Sessions and content

| Subject | What the code does |
|---|---|
| Sign-in | The secret of a sign-in link comes after `#`, so the browser doesn’t send it when it opens the page. The [sign-in page](workers/bbs/app/sign/arrival.ts) then sends it in the body of `POST /sign-in`. The board uses a session cookie and removes the Authorization header |
| Rights | The [router](hub-core/door/list.ts) checks the host, and the origin of requests that change something. If a route needs a right, the board checks it. It can answer 401 without a session, 403 without the right and 404 if the record doesn’t exist. A private conference can also answer 404. The Durable Object can check again, for example when a member saves a layout |
| Page | The [content policy](workers/bbs/src/policy.ts) blocks inline scripts and styles. In browsers that support Trusted Types, it also requires them wherever a script could be inserted |
| Files | The board checks the [type of each file and who can open it](docs/data.md#files), and serves uploads with a restrictive policy |
| Keys | The key of the email service is in the Secrets Store of the Cloudflare account. Keep secrets out of the repository, and [scan the history](CONTRIBUTING.md#before-you-send-a-change) before you share it |

## What the board doesn’t do

- Private messages aren’t end-to-end encrypted. The person who runs a board could read what it stores.
- Files aren’t checked for viruses.
- The request limits slow down a flood of requests. Protection against a large attack also depends on Cloudflare.

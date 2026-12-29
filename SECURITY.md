# Security

## Report a fault

Use « Report a vulnerability » in the Security tab of this repository. Your report stays private between you and the people who maintain the board.
Please do not open a public issue for a fault that could harm the members of a board.

Say which address or which file has the fault, what you did, what you saw, and the commit you tested. For a hosted board, include the [running version and tag](docs/operator.md#check-the-running-release). Omit session cookies, links, names, addresses and private messages.
We answer in the same place. A repair comes with a test that fails without it.

## Test on your own computer

Use the [temporary local board](README.md#run-it-on-your-own-computer) and its invented accounts for security tests. Leave live boards alone. Do not flood them, test another person’s account or read somebody else’s data.

## Service access

| Service | Who can use it and what can close it |
|---|---|
| [Board](workers/bbs/src/index.ts) | The [request path](docs/architecture.md#request-path) separates registered doors from assets and the page handler. Missing or empty `SESSION_SECRET_1` or `OPERATORS` gives 503 on the routed branch, including registered public pages and health. Country refusal can give 403 first except on `/health`. |
| [Seal](workers/seal/src/index.ts) | Only the board has permission to request address operations and mail. The public handler is closed. Missing `NAMES_SECRET_1` or a missing `RESEND_KEY` binding closes the seal, including link requests and address bars. Existing sessions can still work. If the binding exists but the vault cannot supply the key, sending fails. See [mail delivery](docs/operator.md#when-a-sign-in-letter-does-not-arrive). |
| [Telemetry](workers/telemetry/src/index.ts) | The public handler is closed. The private Desk accepts `night` and `view` from the board. The [console door](workers/bbs/src/ops/telemetry.ts) requires the staff right `operate` and closes without the binding. |
| [Portal](workers/bbs/src/agent/portal.ts) | The board uses a private service binding. Without it portal requests fail. A connection belongs to the [member who starts it](docs/areas/agent.md). |
| [Practice stand-in](workers/stand-in/src/index.ts) | The practice tool’s `hand` can read test letters and calls and set responses. Use invented data. The practice vault needs `SEED`. |

## Sessions and content

| Subject | What the code does |
|---|---|
| Sign-in | The link secret follows `#`. The first page request omits it. The [arrival page](workers/bbs/app/sign/arrival.ts) sends it in the body of `POST /sign-in`. The board uses a session cookie and strips the Authorization header. |
| Rights | The [router](hub-core/door/list.ts) checks the host and the origin of browser writes. A required right invokes a gate. A missing session can give 401, a missing right 403 and a missing record 404. A private conference can also give 404. An object can check again, as when a member saves a layout. |
| Page | The [policy](workers/bbs/src/policy.ts) blocks inline scripts and styles and requires Trusted Types for script sinks in browsers that support them. |
| Files | The board checks [type and access](docs/data.md#files) and serves uploads with a restrictive policy. |
| Keys | The host’s vault holds the mail service key. Keep secrets out of the repository and [scan the history](CONTRIBUTING.md#before-you-send-a-change). |

## What the board does not do

- Private messages are not encrypted from end to end. The person who runs a board could read its stores.
- Files are not checked for viruses.
- The counts slow a flood down. Protection against a large attack also depends on the network host.

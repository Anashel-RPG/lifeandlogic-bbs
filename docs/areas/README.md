# Find an area

Start with the window or command on the left. Each guide links the page to its server files, records and tests. For a first change, follow [one draft through Send](mail.md).

| Window or command | Server area and guide | Route or message to follow |
|---|---|---|
| Connect and Sign In | [sign](sign.md) | `POST /sign-in` |
| A shared board link | [public](public.md) | `GET /board/:name` |
| Desktop, Settings and User Guide | [desk](desk.md) | `PUT /api/desk/settings` |
| Bulletin Boards | [board](board.md) | `GET /api/desk/board` |
| Permissions and Community | [conf](conf.md) | `GET /api/conferences/:id/posts` |
| Directory and My Profile | [people](people.md) | `GET /api/people/:id` |
| MailBox and New Message | [mail](mail.md) | `POST /api/drafts/:id/send` |
| Public Chat and private rooms | [chat](chat.md) | `POST /api/rooms/:id/lines` |
| Calendar and Invitation | [dates](dates.md) | `POST /api/dates/:id/answer` |
| Attach a File and File Library | [files](files.md) | `POST /api/files` |
| Find | [search](search.md) | `GET /api/search` |
| Connect Your Agent in a portal folder | [agent](agent.md) | `POST /api/agent/connect` |
| Copy or Delete My Account | [leave](leave.md) | `POST /api/export` or `POST /api/leave` |
| Operator’s Console and Telemetry | [ops](ops.md) | `GET /api/ops/telemetry` |
| A typed request or live message | [shapes](shapes.md) | The lobby sends `board`. |
| Help and opening text | [words](words.md) | `GET /help` |

## Shared files

For [`GET /health`](../../workers/bbs/doors.txt#L2), start in the board entry point. The [operator’s guide](../operator.md#check-the-running-release) explains how to read the running version and tag.

1. [Page parts](../../workers/bbs/app/parts.ts) supply screens and commands. The [shell](../../workers/bbs/app/shell/index.ts) registers them. Its [window code](../../workers/bbs/app/shell/windows.ts) ties the screen and its subscriptions to the lifetime of the window.
2. The [request helper](../../workers/bbs/app/kit/api.ts) builds the address from the typed request. The [board entry point](../../workers/bbs/src/index.ts) joins the registered routes. Follow the [request path](../architecture.md#request-path) to the handler.
3. Look up the method and path in the [door table](../../workers/bbs/doors.txt). Read across for the class, required right and counter. A dash means the door declares none in that column. A handler can still check the record itself.
4. Find the writer in the [store register](../../workers/bbs/stores.txt). Each row describes what stays, who reads it and what an erase does.
5. A later change can reach the page separately through [live lines](../../workers/bbs/app/kit/lines.ts). Follow the message name to the window’s requested updates and its refresh function.

For controls and offline behaviour, see the [kit](../../workers/bbs/app/kit/README.md). For layout and colours, see the [looks](../../workers/bbs/app/looks/README.md). [Contributing](../../CONTRIBUTING.md) explains how to rebuild the lists and choose a check.

[Documentation contents](../README.md)

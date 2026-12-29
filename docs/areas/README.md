# Area guides

An area is one part of the board, such as mail or chat. Each guide follows one action from the window to the place where its data is saved, and lists the files, the stored data and the tests. If this is your first change, read [how a message is sent](mail.md).

| Window or command | Guide | Route or message to follow |
|---|---|---|
| Connect and Sign In | [sign](sign.md) | `POST /sign-in` |
| A shared link to the board | [public](public.md) | `GET /board/:name` |
| Desktop, Settings and User Guide | [desk](desk.md) | `PUT /api/desk/settings` |
| Bulletin Boards | [board](board.md) | `GET /api/desk/board` |
| Conferences, Permissions and Community | [conf](conf.md) | `GET /api/conferences/:id/posts` |
| Directory and My Profile | [people](people.md) | `GET /api/people/:id` |
| MailBox and New Message | [mail](mail.md) | `POST /api/drafts/:id/send` |
| Public Chat and private rooms | [chat](chat.md) | `POST /api/rooms/:id/lines` |
| Calendar and Invitation | [dates](dates.md) | `POST /api/dates/:id/answer` |
| Attach a File and File Library | [files](files.md) | `POST /api/files` |
| Find | [search](search.md) | `GET /api/search` |
| Connect Your Agent, in a portal folder | [agent](agent.md) | `POST /api/agent/connect` |
| Copy or Delete My Account | [leave](leave.md) | `POST /api/export` or `POST /api/leave` |
| Operator’s Console and Telemetry | [ops](ops.md) | `GET /api/ops/telemetry` |
| The format of requests and live updates | [shapes](shapes.md) | The `board` message that the lobby sends |
| Help and the text of a new board | [words](words.md) | `GET /help` |

## How the parts connect

Every area uses the same shared files. To follow an action:

1. **Find the window.** Each area adds its screens and commands through the [page parts](../../workers/bbs/app/parts.ts), and the [shell](../../workers/bbs/app/shell/index.ts) registers them. The [window code](../../workers/bbs/app/shell/windows.ts) stops a window’s updates when it closes.
2. **Find the request.** The [request helper](../../workers/bbs/app/kit/api.ts) builds the address. The [board’s entry file](../../workers/bbs/src/index.ts) brings the routes of every area together, and the [request path](../architecture.md#request-path) shows how a request reaches the code that answers it.
3. **Look up the route.** The [list of routes](../../workers/bbs/doors.txt) gives its class, the right it needs and the counter that limits it. A dash means that the route doesn’t declare one. Its code can still check the record itself.
4. **Find who writes the data.** The [register of stored data](../../workers/bbs/stores.txt) says what each record holds, who reads it and what happens to it when an account is deleted.
5. **Follow the live updates.** A later change can reach the page through a [live connection](../../workers/bbs/app/kit/lines.ts). Use the name of the message to find the windows that listen for it and the function that refreshes them.

[`GET /health`](../../workers/bbs/doors.txt#L2) doesn’t belong to an area. It’s in the board’s entry file, and the [operator’s guide](../operator.md#check-the-running-version) explains how to read its answer.

For controls and offline behaviour, see the [interface kit](../../workers/bbs/app/kit/README.md). For layout and colours, see the [visual themes](../../workers/bbs/app/looks/README.md). [Contributing](../../CONTRIBUTING.md) explains how to rebuild the lists and which checks to run.

[Documentation index](../README.md)

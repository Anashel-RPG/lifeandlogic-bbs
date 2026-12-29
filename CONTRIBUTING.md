# Contributing

Open an issue before a large change, so that we agree on what it does before you write it. A small repair can come directly as a pull request.
Choose a [roadmap item](ROADMAP.md) or use the [feature form](.github/ISSUE_TEMPLATE/feature.md). Use the [fault form](.github/ISSUE_TEMPLATE/fault.md) for ordinary problems. Report [security faults privately](SECURITY.md).

## Follow one change

[Run the local board](README.md#run-it-on-your-own-computer). Find the window in the [area index](docs/areas/README.md). Page and test folders can have different names from the server area. For example, the portal screens use the agent service.

For a change to **New Message**, follow [a draft](docs/areas/mail.md) from the editor to the typed request, member door and saved revision. Check what happens on another device as well as in the window that sends it. Give each new behaviour a test.

Use the [kit](workers/bbs/app/kit/README.md) for controls and the [looks](workers/bbs/app/looks/README.md) for shared styles. In page comments, “the model” means the original drawing of the page without a server. It lives outside this repository. “Version 1” means the [released features](docs/features.md).

## Generated lists

Register an area door in its route file and include it in the [board table](workers/bbs/src/index.ts). Specify the input, right and count. Only the [owner of a record](docs/architecture.md#who-keeps-what) writes it. Document its readers, lifetime and erase action in the source register. The [storage checks](hub-core/check/kept.ts) flag stores they find without a register entry.

| Edit these sources | Assembly writes |
|---|---|
| Board table and area routes | [Registered doors](workers/bbs/doors.txt) |
| Door names and exported object classes | [Telemetry vocabulary](workers/telemetry/src/lists.json) |
| [Common stores](workers/bbs/src/stores.txt) and `workers/bbs/src/<area>/stores.txt` | [Board register](workers/bbs/stores.txt) |
| `test/<area>/bites.json` | [Combined planted faults](test/bites.json) |

Run `node tools/assemble.mjs` to rebuild the lists. Use `node tools/assemble.mjs --check` to detect stale files without writing. [Assembly](tools/assemble.mjs) also checks that each fault’s source text occurs once in its file. For a rule that protects people, plant a fault that makes its test fail. Run `npm run bites` to check those failures.

The first line of a code file names the rules it follows, such as `// follows: door, need`. `npm run check` reads them. Some declaration files start with an ordinary comment. Leave the comments that a tool reads as they are. The shared library in `hub-core` has a recorded version and file prints. Open an issue to propose a change there.

## Choose a check

| Scope | How to check it |
|---|---|
| Working files | `npm test` builds the page, runs Vitest and checks the style sheets. |
| One window | [Stage a scene](workers/bbs/app/kit/README.md#to-look-at-one-screen) in a browser with invented answers. |
| Feature references | `node tools/scan/features.mjs` checks the [two lists](docs/features.md) and test references. |
| Acceptance | [The runner](tools/accept.mjs) needs a private folder with `ACCEPT.md`. It selects numbered [scripts](tools/accept/order.mjs) from that list. The public copy lacks those inputs. |

## Before you send a change

1. Commit the change on your copy.
2. Run `npm run check`. It installs the last commit in an empty folder and checks the rules, types, tests and dry build.
3. Run `node tools/scan.mjs --open` to check files and history for keys, personal paths, addresses and picture metadata. If you change the scan, run `npm run scan:test` too.
4. In the [pull request](.github/pull_request_template.md), describe what changes for the person using the board and give the checks and results.

Use invented people in tests and examples. End addresses in `example.com` or `example.test`.

## Words

The board speaks plain English, in complete sentences. A message says what happened and what the person can do next.

## Pictures

Say who or what drew a picture and with which tool. [ART.md](ART.md) explains why.

## License of what you send

Your code is under the MIT License, and your pictures are under CC BY 4.0, like the rest of the project.

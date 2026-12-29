# Cheat sheet

The commands, addresses and names of the board on one page. Type the commands in the `board` folder. The commands that ship need your [place file](cloudflare.md#4-fill-in-your-place-file) in the same terminal.

## On your own computer

| You want to | Type |
|---|---|
| Open a practice board with sample members | `node tools/practice.mjs` |
| Open an empty one | `node tools/practice.mjs --empty` |
| Choose its port | `node tools/practice.mjs --port 8443` |
| Stop it | Ctrl+C |
| Run the tests | `npm test` |
| Run everything that a release checks | `npm run check` |
| Look for keys and private paths before you share the code | `npm run scan` |

## Your board online

| You want to | Type |
|---|---|
| Say where your place file is, on a Mac or Linux | `export BBS_PLACE="<your folder>/place.json"` |
| The same, in PowerShell | `$env:BBS_PLACE = "<your folder>\place.json"` |
| See which Cloudflare account you are using | `npx wrangler whoami` |
| Rehearse without sending anything | `node publish.mjs next --dry-run` |
| Ship to the practice place | `node publish.mjs next --go` |
| Ship to the live board | `node publish.mjs live --go` |
| Read the list of releases | `node publish.mjs live --log` |
| See where a return would lead | `node publish.mjs live --back` |
| Go back | `node publish.mjs live --back --go --why "<the reason>"` |
| List the names of the secrets | `npx wrangler secret list --name ll-bbs` |

The first release of each place also needs `--first "a new board"`. [Your own board](cloudflare.md) explains each command, and `node publish.mjs` alone prints them all.

## Addresses of a board

| Address | What answers |
|---|---|
| `/` | The Desktop |
| `/board`, `/news`, `/community`, `/user-guide` | That window. [Share a link](operator.md#share-a-link) has the others |
| `/help`, `/history`, `/terms`, `/privacy` | A page of text |
| `/health` | The version that is running |

## Names in your Cloudflare account

| Name | What it is | In practice |
|---|---|---|
| `ll-bbs` | The board | `ll-bbs-next` |
| `ll-bbs-seal` | The mail room | `ll-bbs-seal-next` |
| `ll-bbs-telemetry` | The person counting | `ll-bbs-telemetry-next` |
| None | The stand-in for the mail service | `ll-bbs-stand-in-next` |
| `ll-bbs-files` | The files of the members | `ll-bbs-files-next` |
| `ll-bbs-copies` | The night copies | `ll-bbs-copies-next` |

[Documentation contents](README.md)

# Cheat sheet

Every command, address and Cloudflare name you need, on one page. Type the commands inside the `board` folder. The ones that put a version online also need [your settings file](cloudflare.md#4-fill-in-your-settings-file), named in the same terminal.

## On your own computer

| What you want to do | What to type |
|---|---|
| Start a practice board with sample members | `node tools/practice.mjs` |
| Start an empty practice board | `node tools/practice.mjs --empty` |
| Choose the port of the practice board | `node tools/practice.mjs --port 8443` |
| Stop the practice board | Ctrl+C |
| Run the tests | `npm test` |
| Run every check that a release runs | `npm run check` |
| Look for keys and private paths before you share the code | `npm run scan` |

## Your board online

| What you want to do | What to type |
|---|---|
| Tell the terminal where your settings file is, on a Mac or Linux | `export BBS_PLACE="<your folder>/place.json"` |
| Tell the terminal where your settings file is, in PowerShell | `$env:BBS_PLACE = "<your folder>\place.json"` |
| See which Cloudflare account you’re signed in to | `npx wrangler whoami` |
| Test a release without sending anything | `node publish.mjs next --dry-run` |
| Update the practice board | `node publish.mjs next --go` |
| Update the live board | `node publish.mjs live --go` |
| List past releases | `node publish.mjs live --log` |
| See which version you’d go back to | `node publish.mjs live --back` |
| Go back to the version before | `node publish.mjs live --back --go --why "<the reason>"` |
| List the names of the secrets | `npx wrangler secret list --name ll-bbs` |

The very first release of the practice board and of the live board also needs `--first "a new board"`. [The setup guide](cloudflare.md) explains each command, and `node publish.mjs` on its own lists them all.

## Addresses of a board

| Address | What it opens |
|---|---|
| `/` | The Desktop |
| `/board`, `/news`, `/community`, `/user-guide` | The window with that name. [Share a link](operator.md#share-a-link) lists the others |
| `/help`, `/history`, `/terms`, `/privacy` | A page of text |
| `/health` | The version of the board that’s running |

## Names in your Cloudflare account

| Live board | Practice board | What it is |
|---|---|---|
| `ll-bbs` | `ll-bbs-next` | The board |
| `ll-bbs-seal` | `ll-bbs-seal-next` | The program that encrypts email addresses and sends emails |
| `ll-bbs-telemetry` | `ll-bbs-telemetry-next` | The program that counts requests |
| None | `ll-bbs-stand-in-next` | The stand-in for the email service |
| `ll-bbs-files` | `ll-bbs-files-next` | The members’ files |
| `ll-bbs-copies` | `ll-bbs-copies-next` | The nightly backups |

[Documentation index](README.md)

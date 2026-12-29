# The operator's guide

![A version goes from your computer to the practice place, then to the live board, and can come back](pictures/release.png)

How to put a board online, look after it, and repair it. An operator is the person whom the boards of the 1990s called the sysop.

## Choose a place

| Place | Settings | Services |
|---|---|---|
| [Local board](../README.md#run-it-on-your-own-computer) | The practice tool supplies temporary settings. | The board, seal and telemetry run with a stand-in for mail, the vault and the portal. |
| Hosted practice (`next`) | The release combines the place file with each Worker’s practice settings. | It ships the stand-in, seal, telemetry and board. The stand-in keeps the letters and supplies BoardLink for a configured portal. |
| Live (`live`) | The place file supplies the account and overrides the release settings. | The seal uses the vault and Resend. The board uses the seal. The portal and [telemetry](#the-telemetry) are optional. |

## Put a board online

This is the short form, for somebody who knows Cloudflare. If you do not, [Your own board, step by step](cloudflare.md) explains each step and what you should see.

You need a Cloudflare account with a domain in it, and an account at Resend, which delivers the letters. Both have a price list of their own. Read what they ask for the use you expect.

### 1. Your place

Copy [the example](../tools/release/place.example.json) to a folder outside the repository, and write your own values in it. This file has addresses and numbers. Keep keys out of this file. Replace the sample domains and account and store numbers before shipping. [The release checks](../tools/release/settings.ts) reject example values for a real release. Use different hosts. The live host cannot be below the practice host.

| Line | What it is |
|---|---|
| `account` | the number of your Cloudflare account |
| `host` | the address of your board |
| `practice` | the address of your practice place, where each release goes first |
| `mail` | who the letters come from. Resend must know this domain |
| `vault.store` | the number of your Secrets Store |
| `vault.mail` | the name of the line of the vault that has the key of Resend |
| `vars` | the name of the board, who runs it, the contact page, and whether it is open |
| `portal` | the Worker of a portal in the same account (`service`, `entrypoint`), its `name` for people, its `page` where a member connects their agent, its `home` where an agent accepts new terms, and `live`: whether the board binds it. An operator selects the portal folders in Customize This BBS. The background icon needs a configured portal and a visible BBS with a portal folder. An existing shortcut takes its place. |
| `telemetry.live` | Set this to `true` to include the listener on the live board. |
| `log` | the folder where the releases are written down, beside this file |

In `vars`, change an existing text or number to another of the same kind. The host, page, sender and portal values come from their own fields. Change lists and nested settings such as `LIMITS` in [the board settings](../workers/bbs/wrangler.jsonc) and commit them.

A file called `Life-and-Logic-BBS-User-Guide.pdf` beside the place file replaces the downloadable PDF. The default PDF names no board address. The [reader](../workers/bbs/app/guide/reader.ts) draws its own pages and inserts the browser’s host.

A file called `portal-site.png` beside the place file replaces the icon of the portal’s website. It is a PNG of 96 by 96 pixels.

In bash or zsh, set the path with this command.

```sh
export BBS_PLACE="<your folder>/place.json"
```

In PowerShell, use this command.

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

### 2. The key of the mail service

For a new installation, replace the quoted placeholders with the store name, store number and vault entry name. Create the store first. The command prompts for the key separately. Keep the value out of the command line.

```
npx wrangler login
npx wrangler secrets-store store create "<name>" --remote
npx wrangler secrets-store secret create "<number of the store>" --name "<vault.mail>" --scopes workers --remote
```

### 3. The buckets

Each hosted place needs two buckets. The copies of the live board leave after 30 days, as [the data guide](data.md) promises to members. The practice copies leave after one day.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

Check the age and the scope of each rule in R2. [The release](../tools/release/road.ts) checks only for an enabled deletion rule on each copies bucket. A wrong age or a prefix that misses the copies can pass.

### 4. The secrets

Each one is a line of at least 32 random characters, except the two lists of addresses. Make a different one for each name. Protect `NAMES_SECRET_1`. Without it the seal cannot open the stored addresses.

| Worker | Secret | What it is |
|---|---|---|
| `ll-bbs-seal` | `NAMES_SECRET_1` | seals the email addresses |
| `ll-bbs` | `SESSION_SECRET_1` | signs the sessions and the links |
| `ll-bbs` | `OPERATORS` | the addresses of the operators, with commas |
| `ll-bbs` | `INVITED` | the addresses that may join while the board is closed, with commas. You can leave it out |

```
npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal
```

Do the same for the practice place, with the names `ll-bbs-seal-next` and `ll-bbs-next`, and other values. The practice stand-in, `ll-bbs-stand-in-next`, has one secret, `SEED`.

Check [which service closes](../SECURITY.md#service-access) when you see `SECRET_MISSING`. List the names on the affected Worker. For the seal use `ll-bbs-seal`.

```
npx wrangler secret list --name ll-bbs
```

Restore the missing setting with its original value. Check [the running release](#check-the-running-release) and record any new Worker version as in [the operator change](#add-an-operator-or-take-one-away).

### 5. The first release

Commit your files. Build without shipping first. Then ship to hosted practice. Check the result there before you ship the same commit to live. Use `--first` only for a new place with an empty release log.

```sh
node publish.mjs next --dry-run
node publish.mjs next --go --first "a new board"
node publish.mjs live --go --first "a new board"
```

A dry run can build uncommitted files and skip the commit check. A release requires a clean commit. It gathers problems across Workers, including settings, secrets, buckets and release history. It can reuse a successful check of the same commit with the same Node version for less than 12 hours. Live checks the practice record for each Worker.

### 6. Open the doors

With the default hosted settings the board is closed. Only addresses in `OPERATORS` or `INVITED` can join. Bulletin Boards opens with eight icons. The six language rooms sit inside Language Rooms. Support is on the home screen and opens from Help too. Community shows the [boards this member can find](areas/conf.md). Sign in with your own address and look around.

To open it to everybody, write `"OPENING": "open"` in the `vars` of your place and ship again. A request to the board queues the opening date and the first announcement. Look in the home folder. The News window has its own announcements.

Read `/terms` and `/privacy` before you open. They describe this code as it is, and the laws of your country may ask for more.

### When a sign-in letter does not arrive

A confirmation on the page tells you that the board received a request. Check the address, the wait on the page and whether the address may join. A repeated request during a wait need not produce a letter.

| What you find | What to do |
|---|---|
| The seal cannot make an address print. | Check its [required bindings](../SECURITY.md#service-access). Restore service and request a new link. |
| The log says `UNEXPECTED` with `ask-link`. | Check the address lookup and member service. If the member has no saved request, ask again after the wait. |
| The log says `COUNT_REACHED` with `links-of-one`. | Use a valid link already sent or request one when the daily limit allows it. |
| The log says `VENDOR_REFUSED`. | Check the seal’s mail log, vault access, sending domain and provider quota. A temporary failure leaves the letter for another attempt. |
| The log says `OWED_REFUSED`. | The refusal ends this delivery. Correct the cause and request a fresh link. |

Set `LIMITS.letters` to a whole number from 1 to 100,000 within the mail plan. Newcomers can use three quarters of the daily budget, rounded down with a minimum of one. Each address has a separate limit of 20 links a day. The first ten links per operator use a separate budget within that limit. Allow for these and for alerts, which go directly through the seal to each operator.

## Every day

![The Operator’s Console, with the reports in the middle and the switches below](pictures/screen-console.png)

Choose **Service → Operator’s Console** to find the reports, members, notices, switches and the log.

| You want to | Where |
|---|---|
| Answer a report | Reports. Choose a decision and write its reason. The member who reported receives the answer |
| Remove, fold or restore an item | in its report |
| Suspend a member, for some days or until you decide | Members, or the report. They can still copy and delete their account |
| Bar an address | Members, or the report. The account closes, and the same address cannot join again |
| Lift the bar of an address | Members. When the account has ended, type the address |
| Tell something to everybody | Notice to Everyone. It shows on every open page |
| Stop new members for a while | the switch of the sign-ups. Somebody who has a link and no name yet waits too. The addresses of `OPERATORS` and `INVITED` still join |
| Read the first messages of new members before the others do | the switch that makes them wait |
| See who decided what | the log |

Each decision asks for a reason and is written in the log. So is each opening of a reported message, post or chat line. The console offers no command to edit the log. Keep names out of reasons because the people concerned read them. The log substitutes member numbers for recognised names and covers email addresses.

### Accounts and access

An operator can close a report about themself, and the log shows who decided. When there are two operators, let the other one judge it.

An operator cannot suspend, bar or erase another operator. Take the address out of `OPERATORS` first.

A file is removed with the whole message that contains it, its words and its other files included. The text of a removed post leaves after 30 days, and you cannot show it again after that. A chat line leaves its room 30 days after it was said. You can still close a report about a text that has left.

A bar holds one address. The same person can come back with another address, or with a tag in the same one, as `name+tag@example.com`. When that happens, make the first messages of new members wait, or stop the sign-ups for a while.

A suspended member can delete their account, then join again with the same address. To keep that address out, bar it while the account is still there. A suspension never takes the place of a bar.

When you erase the account of a suspended member, your reason goes to them in the last letter. When an account ends, the name of the member leaves every reason of the log and of the reports, and “Former member” stands in its place.

A conference that becomes private takes the access of visitors away. An operator can give it again once the conference is open. Every member who can read a whole message can open its files. A visitor and a suspended member read the words alone.

A barred person can ask you for a copy of their account, or for its deletion. Restore the account, then suspend it with your reason. The member can sign in and copy or delete the account while writing stays closed. Bar the address again when they have their copy, if it must stay out. You can also erase the account yourself when they ask for it, and the print of the address stays.

While the only controller of a private conference is suspended or barred, nobody runs it, and that includes you. Once their account is erased, the console marks it « no controller » in « Messages to approve », and you can read it and give that role to somebody.

### Reports and replies

Three reports by three members who joined more than a week ago fold a post, a chat line or a file of a conference by themselves. It stays folded until you decide. A private message and a profile never fold.

An answer keeps the title of the post and the words that it quotes. After a post is removed or sealed, read the answers under it, report each one that repeats what had to go, and decide on it in the same way.

### An item that may harm a child

1. The member confirms the reason before sending the report. The board seals the item. Nobody can open it on screen, including the operator. Its words stay in place under seal until you record the notice.
2. If the report is a mistake, choose **Give the Item Back** before recording a notice. The item opens again, the log keeps your reason and the report awaits a decision. You can suspend a member who misuses this reason.
3. Decide without viewing the item. If in doubt, keep it closed and notify the police. Record the notice date. This starts permanent removal from the original location. You can correct the date while the sealed box exists.
4. When the police request a copy, make the handoff before the [scheduled end](data.md#sealed-cases), including when a judge orders longer preservation. Check the deadline after a late entry or correction. The board has no setting for a longer order.

The archive is a `.tar` file. Even for a report about one file, it includes the surrounding message, its title, words, author, destination and date. In `item.json`, `"reported": true` identifies the reported file. A missing file has `"here": false` and no bytes in the archive. The log records the handoff before the first byte leaves. Only the same operator can repeat it, for one hour from the first handoff. Each handoff goes in the log.

The console gives steps for Québec and Canada. The [guide](../workers/bbs/src/words/guide.ts) states that it has no legal review. Get local advice before opening the board.

### A copyright notice

A notice arrives through your contact page. Send its text to the member who posted, in a message of the board, and confirm to the person who wrote that you did. Report the post yourself with the reason « Copyright », so that the log keeps the case and the number of the member. Keep the notice for six months, or for one year when the person goes to court and tells you so. The terms promise it. You may also remove the post.

### The promises that a person keeps

The terms, the privacy page and the letter to a barred person promise five things that no code does. You do them yourself. The left side has the words that people read.

| The board says | What you do |
|---|---|
| The operator suspends the account of a person who seems to be under 16, checks the facts, and deletes the account if this is the case. | Suspend the account in Members as soon as you learn it, and ask the person. Erase the account when they are under 16, and restore it when they are 16 or older |
| They answer in writing within 30 days. | Read what comes through your contact page every week at least. Answer each request about personal information in writing, within 30 days of the day when it came |
| We keep your notice and the member number of that person for six months. | Keep each copyright notice and the number of the member who posted in your own files. Erase both after six months, or after one year when the person goes to court and tells you so |
| We announce a change on the board at least 30 days before it applies. | Write a News item that gives the change of the terms and its date. Ship the new terms on that date, 30 days after the News item at the earliest |
| You can also ask us for a copy of your account or for its deletion. | Restore the account of a barred person who writes to you, then suspend it with your reason. They sign in and take their copy. Erase the account when they ask for its deletion |

## Share a link

Each address opens its window. A visitor who needs an account signs in first, and the window opens after.

| Address | What opens |
|---|---|
| `/news`, `/news/4` | the announcements, and announcement 4 |
| `/board` | Bulletin Boards |
| `/board/introduce-yourself`, `/board/introduce-yourself/12` | a board, and its message 12. The names are in [the list of board names](../workers/bbs/src/words/links.ts) |
| `/user-guide`, `/user-guide/7` | the User Guide, and its page 7 |
| `/bbs/the-night-pier` | the BBS named « The Night Pier » |
| `/community`, `/chat`, `/calendar`, `/files`, `/directory`, `/search`, `/mail`, `/settings` | the window of that name |

A board that you make later is at `/c/` and its number.

## Add an operator, or take one away

Change the secret `OPERATORS`. A new operator signs in again to receive the console. The [staff gate](../workers/bbs/src/ops/gate.ts) checks the current address list and the right in `Access` on each request. Somebody who is no longer in the list loses the console at their next request. Keep at least one address in the list. An empty list closes the [registered doors](../SECURITY.md#service-access).

```
npx wrangler secret put OPERATORS --name ll-bbs
node publish.mjs live --note "a new operator" --only bbs --go
```

The second command writes the new version in the log of releases. Without it, the next release stops, because it finds a version that it does not know.

## Ship a change

Commit it, then ship it to `next` and to `live`.

```
node publish.mjs next --go
node publish.mjs live --go
```

For a live Worker with a previous release and a return class other than A, include a line like this in the commit message. Explain what remains after a return.

```
Stays: the new column of the reports, which the version before does not read
```

The release checks each Worker after shipping it. Practice rehearses a return and comes forward again when there is an earlier successful commit and the class allows it. It skips classes C and D.

### Check the running release

Read the log for the affected place. Compare each Worker’s version and commit with the version serving there.

```sh
node publish.mjs next --log
node publish.mjs live --log
```

For the board, `GET /health` returns `name`, `version` and `tag`. A release uses the first 12 characters of the commit as the tag. Missing metadata can leave the tag empty. Adding `?commit` changes nothing. The path works from every country and needs the [board settings](../SECURITY.md#service-access).

A failed check can trigger a return of that Worker. Classes C and D and an uncertain verdict stop automatic return. A result of `returned` confirms a return. With `stopped`, check every Worker before trying again. Earlier Workers may already serve the new version. A group return skips the stand-in. It leaves a new seal or telemetry Worker on its first version if it has only one recorded commit. The board is still a return target.

Check [object wait times](architecture.md#request-path) before changing `PATIENCE`. Its hosted setting is 1.

## The telemetry

[Telemetry](telemetry.md) explains the three pages, what each figure means and what to do about it. This part covers the settings and the faults.

Open **Operator’s Console → Telemetry** for requests, objects and files. Practice includes the listener. To ship it before the board on live, add this field to the place file.

```
"telemetry": { "live": true }
```

The listener needs no secret or public address. Set the live option to `false` and ship to remove it. A return restores the bindings of the selected board version. An older version can hide the window while the listener still counts. A new release sets both together.

| What you see | What to check |
|---|---|
| No Telemetry button | Check the operator’s access and whether the board reports a telemetry binding. Omitting the option disables it on live only. |
| Empty columns | Check when collection starts. Earlier periods have no measurement. A missed run or a sum lost after retries can also leave a gap. Look for `STORE_FAILED` on `Counts` before drawing conclusions about availability. |
| Old object or file totals | Check the last completed [nightly count](architecture.md#what-is-counted). Watch saves its place between pages and reports a whole night together. |
| No recent sweep | A `job: sweep` entry sums minute buckets from the start of the minute one hour ago. It schedules another hour only while doors, objects, nights or versions still have rows. |

## Go back

```
node publish.mjs live --back
node publish.mjs live --back --go --why "<the reason>"
```

The first command previews the return. Check the target, then give a reason in the second command. A return changes the running version and leaves stored rows and files in place.

## When something goes wrong

The board alerts the operators when a new kind of trouble appears. The first window of the console shows what is still open. After five report calls in the last hour, an ordinary report waits. Each call can reach several operators. A sealed case bypasses the wait and counts towards it.

| The letter says | What to do |
|---|---|
| Some requests could not be answered | Read the log of the Worker at that time. If it began with a release, go back |
| Work has waited for more than an hour | Read the log for `OWED_LATE` and `JOB_FAILED`. The work is kept and tried again |
| The copy of the night failed | Look at the bucket of the copies. The copy is tried again each hour |
| An object is too big for the copy of the night | It has no new copy, and its last one expires under the [bucket rule](#3-the-buckets). When it is a conference, open a second one for what comes next: see [Capacity](capacity.md). The copy is tried again each night, and the object can pause answers for up to 20 seconds during a large copy |
| No copy is recent enough | Look at the bucket and at the log of the Worker |
| One place has asked for sign-in links up to its limit | Nothing, unless it lasts. Look at the reports and at the new accounts of the day |
| The letters of today are used up | Raise `LIMITS.letters` when your plan at Resend allows it, or wait for tomorrow. Check the separate [operator allowance](#when-a-sign-in-letter-does-not-arrive) |

Once a week, look for `CEILING_NEAR` in the log of the Worker. It says that an object has reached half of a ceiling, and [Capacity](capacity.md) says what to do.

## Copies

[Objects with the copy layer](../workers/bbs/src/kept.ts) request a night copy on change and renew after 14 days. Access, Watch, Tries and PrintIndex lack this layer. Member copies omit sessions, sign-in links and portal state. Check the [bucket rules](#3-the-buckets) before relying on an older copy.

There is no command here to restore a live board. Prepare a procedure and rehearse it in the practice place before relying on recovery. The [copy methods](../hub-core/object/copy.ts) work on one object at a time.

1. Identify the class, object name and time. Check the copy list and which original files remain in `FILES`. Use `loadCopy` for a saved copy or `returnTo` for a moment within the last 30 days.
2. Keep the object closed. Read `copyState` and wait for loading and table changes to finish.
3. Reconcile later erasures, work already sent, the highest number seen outside the object and any newer files. Review newer records before acknowledging them. Supply these details to `reopen`. Check the [limits after recovery](data.md#recovery) before restoring access.

[Exercise 56](../tools/accept/56.mjs) uses a local practice tool to restore a conference and a MailBox. It gives an empty list of erasures and checks two files still in their bucket. It does not test a return to a moment in time.

Night copies contain file records. The original bytes stay in `FILES`.

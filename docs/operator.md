# The operator’s guide

![A new version goes from your computer to the practice board, then to the live board. You can go back to the version before](pictures/release.png)

This guide is for the person who runs a board. It covers putting it online, looking after its members, updating it and fixing it when something breaks.

**On this page:** [Choose a board](#choose-a-board) · [Put a board online](#put-a-board-online) · [Every day](#every-day) · [Share a link](#share-a-link) · [Add or remove an operator](#add-or-remove-an-operator) · [Send a new version online](#send-a-new-version-online) · [Telemetry settings](#telemetry-settings) · [Go back](#go-back) · [When something goes wrong](#when-something-goes-wrong) · [Backups](#backups)

## Choose a board

The same code runs in three places. Try a change on your computer, then on the practice board, then on the live board.

| Board | Where its settings come from | What runs |
|---|---|---|
| [On your computer](../README.md#run-it-on-your-own-computer) | The practice tool creates temporary settings | The board, the seal (the program that encrypts addresses and sends emails) and Telemetry. A stand-in replaces the email service, the Secrets Store and the portal |
| Practice, online (`next`) | Your `place.json`, combined with the practice settings of each Worker | The board, the seal, Telemetry and the stand-in, which keeps the emails instead of sending them. It also plays the portal, if you set one up |
| Live (`live`) | Your `place.json`, which replaces the default settings | The board and the seal, which uses the Secrets Store and Resend. The portal and [Telemetry](#telemetry-settings) are optional |

## Put a board online

This is the short version, for people who know Cloudflare. If you don’t, [Your own board, step by step](cloudflare.md) explains each step and what you should see.

You need a Cloudflare account with a domain, and an account at Resend, which delivers the emails. Check the prices of both for the use you expect.

### 1. Your settings file

Copy [the example](../tools/release/place.example.json) to a folder outside the repository, name it `place.json`, and replace every sample value with your own. [The release tool](../tools/release/settings.ts) refuses the sample values. Never write a key in this file.

The live board and the practice board need different addresses, and the live address can’t be a subdomain of the practice one.

| Line | What it is |
|---|---|
| `account` | The ID of your Cloudflare account |
| `host` | The address of your live board |
| `practice` | The address of your practice board, where each version goes first |
| `mail` | The name and address that the emails come from. The domain must be verified at Resend |
| `vault.store` | The ID of your Secrets Store |
| `vault.mail` | The name, in the Secrets Store, of your Resend key |
| `vars` | The name of the board, who runs it, the contact page, and whether the board is open |
| `portal` | An optional website of yours that members can connect to the board. See [the portal line](#the-portal-line) |
| `telemetry.live` | `true` to have Telemetry on the live board |
| `log` | The folder, beside this file, where releases are recorded |

In `vars`, you can replace a text with another text, or a number with another number. The address, contact page, sender and portal have lines of their own. Lists and nested settings, such as `LIMITS`, are in [the board settings](../workers/bbs/wrangler.jsonc), so change them there and commit the change.

You can also put two files beside `place.json`:

- `Life-and-Logic-BBS-User-Guide.pdf` replaces the PDF that members can download. The default one doesn’t mention the address of any board. The [User Guide on screen](../workers/bbs/app/guide/reader.ts) isn’t affected, and shows the address of your board.
- `portal-site.png` replaces the icon of the portal’s website. It must be a PNG of 96 by 96 pixels.

Then tell the terminal where the settings file is. In bash or zsh:

```sh
export BBS_PLACE="<your folder>/place.json"
```

In PowerShell:

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

#### The portal line

The portal is a Worker in the same Cloudflare account. The line has six values.

| Value | What it is |
|---|---|
| `service` and `entrypoint` | The Worker and the entry point that the board calls |
| `name` | The name that members see |
| `page` | The page where a member connects their agent |
| `home` | The page where an agent accepts new terms |
| `live` | Whether the live board uses the portal |

An operator chooses the portal folders in **Customize This BBS**. The portal’s icon appears on the Desktop once the portal is set up and the member can see a BBS with a portal folder. If a shortcut is already there, the shortcut stays.

### 2. The Resend key

Create the store first, then save the key in it. Replace the quoted placeholders with the name of the store, its ID and the name you wrote at `vault.mail`. The last command asks for the key separately, so it never appears in the command line.

```
npx wrangler login
npx wrangler secrets-store store create "<name>" --remote
npx wrangler secrets-store secret create "<ID of the store>" --name "<vault.mail>" --scopes workers --remote
```

### 3. The buckets

Each board that is online needs two buckets, one for files and one for backups. Backups of the live board are deleted after 30 days, as [the data guide](data.md) promises members. Backups of the practice board are deleted after one day.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

Check in R2 that each rule has the right number of days and covers the whole bucket. [The release tool](../tools/release/road.ts) only checks that a deletion rule exists and is turned on, so it won’t notice a wrong number.

### 4. The secrets

`OPERATORS` and `INVITED` are lists of addresses. Every other secret is a line of at least 32 random characters, different each time. Keep a copy of `NAMES_SECRET_1` in a safe place, because the stored email addresses can’t be decrypted without it.

| Worker | Secret | What it does |
|---|---|---|
| `ll-bbs-seal` | `NAMES_SECRET_1` | Encrypts the email addresses |
| `ll-bbs` | `SESSION_SECRET_1` | Signs the sessions and the sign-in links |
| `ll-bbs` | `OPERATORS` | Lists the operators’ addresses, separated with commas |
| `ll-bbs` | `INVITED` | Lists the addresses that can join while the board is closed, separated with commas. Optional |

```
npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal
```

Do the same for the practice board, with `ll-bbs-seal-next`, `ll-bbs-next` and different values. The stand-in, `ll-bbs-stand-in-next`, has one secret, `SEED`.

If you see `SECRET_MISSING`, a secret isn’t set. [Service access](../SECURITY.md#service-access) says which part of the board stops in each case. List the names that the Worker has, using `ll-bbs-seal` for the seal:

```
npx wrangler secret list --name ll-bbs
```

Put the missing secret back with its original value. Then [check the running version](#check-the-running-version) and record the new version, as you would after [changing the operators](#add-or-remove-an-operator).

### 5. The first release

Commit your files, then start with a dry run, which builds the board without sending it. Send it to the practice board, look at the result, and send the same commit to the live board. Use `--first` only for a board that has no releases yet.

```sh
node publish.mjs next --dry-run
node publish.mjs next --go --first "a new board"
node publish.mjs live --go --first "a new board"
```

A dry run accepts files you haven’t committed. A real release doesn’t. It checks the settings, secrets, buckets and past releases of every Worker, and lists all the problems together. If the same commit passed the checks less than 12 hours ago with the same version of Node.js, the release uses that result. A release to the live board also checks that each Worker passed on the practice board.

### 6. Open the board

A new board is closed, so only the addresses in `OPERATORS` and `INVITED` can join. Sign in with your own address and look around. Bulletin Boards has eight icons, and the six language rooms are inside **Language Rooms**. Support is on the home screen and in the Help menu. Community shows the [BBSs that a member can find](areas/conf.md).

Read `/terms` and `/privacy` before you open. They describe this code as it is, and the laws of your country may require more.

To open the board to everybody, write `"OPENING": "open"` in the `vars` of `place.json` and send a new version online. The next time somebody visits, the board records its opening date and publishes a first announcement in the home folder. The News window has its own announcements.

### When a sign-in email doesn’t arrive

The confirmation on the page only means that the board received the request. First check the address, whether it’s allowed to join, and whether the page asks the person to wait. If they ask again before the wait is over, the board may not send another email.

| What you find | What to do |
|---|---|
| The seal can’t look up the address | Check the [settings it needs](../SECURITY.md#service-access). Once it works again, request a new link |
| The log says `UNEXPECTED` with `ask-link` | The board couldn’t look up the address or reach the member’s data. If no request was saved for the member, ask again after the wait |
| The log says `COUNT_REACHED` with `links-of-one` | This address reached its limit for the day. Use a link that was already sent, or ask again when the limit allows it |
| The log says `VENDOR_REFUSED` | Resend refused the email. Check the seal’s log, its access to the Secrets Store, the sending domain and your Resend quota. If the problem is temporary, the board tries again |
| The log says `OWED_REFUSED` | The email was refused for good. Fix the cause and request a new link |

`LIMITS.letters` is the number of emails the board can send each day. Set it to a whole number from 1 to 100,000 that your Resend plan allows.

- New members can use up to three quarters of that number.
- Each address can receive 20 links a day.
- The first ten links of each operator come from a separate allowance, so operators can still sign in when the daily number is used up.
- Alerts to operators don’t count towards the limit, so leave room for them in your plan.

## Every day

![The Operator’s Console, with the reports in the middle and the switches below](pictures/screen-console.png)

Choose **Service → Operator’s Console**. This is where you’ll find the reports, the members, the notices, the switches and the log.

| What you want to do | Where to do it |
|---|---|
| Answer a report | **Reports**. Choose a decision and write your reason. The member who sent the report receives the answer |
| Remove, fold or restore an item | In the report about that item |
| Suspend a member, for a few days or until you decide | **Members**, or the report. They can still copy and delete their account |
| Bar an address | **Members**, or the report. The account closes, and nobody can join again with that address |
| Let a barred address back in | **Members**. If the account no longer exists, type the address |
| Tell something to everybody | **Notice to Everyone**. It appears on every open page |
| Stop new members for a while | The sign-up switch. It also holds people who have a link but haven’t chosen a name. The addresses in `OPERATORS` and `INVITED` can still join |
| Read the first messages of new members before they’re published | The switch that makes them wait |
| See who decided what | The log |

Every decision asks for a reason, which is written in the log. The log also records each time an operator opens a reported message, post or chat line, and the console has no command to change it.

The people concerned can read your reasons, so don’t write names in them. If you do, the log replaces the names it recognizes with member numbers and hides email addresses.

### Accounts and access

**Reports about an operator.** An operator can close a report about themself, and the log shows it. If there are two of you, let the other one decide. An operator can’t suspend, bar or delete another operator until that person’s address is taken out of `OPERATORS`.

**Removing something.** When you remove a file, you remove the whole message that contains it, with its text and its other files. The text of a removed post is deleted after 30 days, and you can’t bring it back after that. A chat line is deleted 30 days after it was written. You can still close a report about a text that’s gone.

**Barring an address.** A bar applies to one address. The same person can return with another one, or with a variation such as `name+tag@example.com`. If that happens, hold the first messages of new members, or stop sign-ups for a while.

**Suspending a member.** A suspended member can delete their account, then join again with the same address. If you want to keep that address out, bar it while the account still exists.

**Ending an account.** If you delete the account of a suspended member, they receive your reason in their last email. Their name is then replaced with “Former member” in the reasons kept in the log and in the reports.

**Making a conference private.** When a conference becomes private, visitors lose access to it. If it’s opened again later, an operator can give them access back. Members who can read a whole message can open its files. Visitors and suspended members can only read the text.

**When a barred person writes to you.** They may ask for a copy of their account, or for its deletion. For a copy, restore the account, then suspend it and give your reason. The person can then sign in and copy or delete the account, but can’t write. Once they have their copy, bar the address again if it must stay out. You can also delete the account yourself when they ask for it. The board keeps the print of the address, so the bar still works.

**When a private conference has nobody in charge.** If its only controller is suspended or barred, nobody runs it, and you can’t open it either. Once that person’s account is deleted, the console marks the conference « no controller » in « Messages to approve ». You can then read it and give the controller role to somebody.

### Reports and replies

If three members who joined more than a week ago report the same post, chat line or conference file, the board folds it automatically. It stays folded until you decide. Private messages and profiles are never folded this way.

A reply keeps the title of the post and the words it quotes. After you remove or seal a post, read the replies under it. Report each one that repeats what had to go, and decide on it in the same way.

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

Each address opens a window. If it needs an account, visitors sign in first and the window opens afterwards.

| Address | What it opens |
|---|---|
| `/news`, `/news/4` | The announcements, or announcement 4 |
| `/board` | Bulletin Boards |
| `/board/introduce-yourself`, `/board/introduce-yourself/12` | A conference, or its message 12. See [the list of names](../workers/bbs/src/words/links.ts) |
| `/user-guide`, `/user-guide/7` | The User Guide, or its page 7 |
| `/bbs/the-night-pier` | The BBS named « The Night Pier » |
| `/community`, `/chat`, `/calendar`, `/files`, `/directory`, `/search`, `/mail`, `/settings` | The window with that name |

A conference that you create later has the address `/c/` followed by its number.

## Add or remove an operator

Change the secret `OPERATORS`, then record the new version.

```
npx wrangler secret put OPERATORS --name ll-bbs
node publish.mjs live --note "a new operator" --only bbs --go
```

Don’t skip the second command. Without it, your next release stops, because it finds a version that isn’t in the list of releases.

A new operator has to sign in again to see the console. The board [checks the list](../workers/bbs/src/ops/gate.ts) at each request, so a person you remove loses the console right away. Always keep at least one address in the list. If it’s empty, [the board stops answering](../SECURITY.md#service-access).

## Send a new version online

Commit your change, send it to the practice board (`next`), then to the live board.

```
node publish.mjs next --go
node publish.mjs live --go
```

The release tool gives each change a class, from A to D, that says how safely the board can go back to the version before it. If the class isn’t A and the live board already has a previous release, add a line like this one to your commit message. It explains what would remain after going back.

```
Stays: the new column of the reports, which the version before does not read
```

The release tool checks each Worker after sending it. On the practice board, it also rehearses going back and forward again, if an earlier version exists and the class is A or B.

### Check the running version

Compare the version and commit of each Worker in the list of releases with what’s running.

```sh
node publish.mjs next --log
node publish.mjs live --log
```

To see what the board itself is running, open `/health`. It answers with `name`, `version` and `tag`, where the tag is the first 12 characters of the commit. The tag can be empty if that information is missing. Unlike the rest of the board, `/health` answers visitors from every country. It still needs the [board’s settings](../SECURITY.md#service-access).

If a check fails after a release, the tool can take that Worker back to its previous version. It doesn’t do so for classes C and D, or when the result of the check is unclear.

- `returned` means that the Worker is back on its previous version.
- `stopped` means that you have to look at every Worker before you try again, because some may already run the new version.

When several Workers go back together, the stand-in isn’t included. A seal or Telemetry Worker that has only one recorded version stays on it, and the board still goes back.

Before you change `PATIENCE`, read [how long the board waits for an object](architecture.md#request-path). It’s set to 1 online.

## Telemetry settings

[The telemetry guide](telemetry.md) explains the three pages, what each number means and what to do about it. This section covers the settings and the faults.

The practice board always has Telemetry. To have it on the live board, add this field to `place.json` and send a new version online.

```
"telemetry": { "live": true }
```

It needs no secret and no public address. To turn it off, set it to `false` and send a new version.

If you go back to a version of the board from before Telemetry was turned on, the window disappears but the counting goes on. The next release puts both back in step.

| What you see | What to check |
|---|---|
| There’s no Telemetry button | Whether you’re signed in as an operator, and whether Telemetry is turned on for the live board |
| Some columns are empty | When counting started, because earlier periods have no numbers. Lost batches can also leave a gap. Look for `STORE_FAILED` on `Counts` before you conclude that the board was unreachable |
| The totals for objects or files are old | When the last [nightly count](architecture.md#what-is-counted) finished. `Watch` sends the totals of a night only once it has gone through everything |
| There’s no recent `job: sweep` in the log | Whether the board has received any requests lately. Once an hour, this job logs the number of requests of the past hour and deletes the numbers that are too old to keep. It stops when no numbers are left |

## Go back

```
node publish.mjs live --back
node publish.mjs live --back --go --why "<the reason>"
```

The first command shows which version you’d go back to. If it’s the right one, run the second command with your reason. Going back changes the version that runs. The messages, members and files stay as they are.

## When something goes wrong

The board emails the operators when a new kind of problem appears, and the first window of the console shows the problems that are still open. Once five alerts about reports have gone out in an hour, the next ordinary report waits. A report about an item that may harm a child never waits, but it counts as one of the five.

| The email says | What to do |
|---|---|
| Some requests could not be answered | Read the log of the Worker at that time. If the trouble began with a release, go back |
| Work has waited for more than an hour | Look for `OWED_LATE` and `JOB_FAILED` in the log. The work is saved, and the board tries again |
| The copy of the night failed | Look at the backup bucket. The board tries the backup again each hour |
| An object is too big for the copy of the night | It has no new backup, and its last one will be deleted under the [bucket rule](#3-the-buckets). If it’s a conference, open a second one for new messages, as explained in [Capacity](capacity.md). The board tries again each night, and that conference can stop answering for up to 20 seconds during a large backup |
| No copy is recent enough | Look at the backup bucket and at the log of the Worker |
| One place has asked for sign-in links up to its limit | Nothing, unless it lasts. Then look at the reports and at the accounts created that day |
| The letters of today are used up | Raise `LIMITS.letters` if your Resend plan allows it, or wait until tomorrow. Operators have a [separate allowance](#when-a-sign-in-email-doesnt-arrive) |

Once a week, look for `CEILING_NEAR` in the log of the Worker. It means that an object has reached half of one of its limits. [Capacity](capacity.md) says what to do.

## Backups

The board makes a nightly backup of each Durable Object that [has this feature](../workers/bbs/src/kept.ts) and has changed. If nothing changes, it makes a new one after 14 days. `Access`, `Watch`, `Tries` and `PrintIndex` aren’t backed up. A member’s backup leaves out sessions, sign-in links and the connection to the portal. The backups list the files, and the files themselves stay in the bucket `FILES`.

There’s no command that restores a live board. If you want to rely on the backups, write your own procedure and rehearse it on the practice board first. The [functions that read a backup](../hub-core/object/copy.ts) work on one object at a time.

1. Find the class of the object, its name and the moment you want to return to. Check which backups exist and which of its files are still in `FILES`. Use `loadCopy` for a saved backup, or `returnTo` for any moment in the last 30 days.
2. Keep the object closed. Read `copyState`, and wait until the loading and the changes to the tables are finished.
3. Work out what happened after the backup: accounts that were deleted, work that was already sent, the highest number seen outside the object, and newer files. Look at newer records before you accept their loss. Give these details to `reopen`. Before you let people back in, check [the limits after a recovery](data.md#after-a-recovery).

[Exercise 56](../tools/accept/56.mjs) restores a conference and a MailBox on your own computer. It assumes that no account was deleted since the backup, and checks two files that are still in their bucket. It doesn’t test `returnTo`.
